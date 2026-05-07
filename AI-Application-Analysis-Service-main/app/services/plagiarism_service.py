# app/services/plagiarism_service.py
"""
Проверка мотивационных писем на уникальность (плагиат-чек).

Подход без pgvector (fallback по ТЗ C.1): embedding'и хранятся как FLOAT8[],
cosine similarity считается в Python через numpy. Для diploma-scale (<10K заявок)
это работает в памяти; при росте — заменить на pgvector + ivfflat-индекс.
"""
from __future__ import annotations

import asyncio
import hashlib
import logging
from typing import List, Optional
from uuid import UUID

import numpy as np
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.analysis import MotivationEmbedding
from app.schemas.plagiarism import PlagiarismMatch, PlagiarismResult

logger = logging.getLogger(__name__)

EMBEDDING_MODEL = "models/gemini-embedding-001"
EMBEDDING_DIM = 768
# ТЗ упоминает 0.85, но на gemini-embedding-001 + русские мотивашки одного формата
# (грант Zharqyn Bolashaq, общая структура «хочу-опыт-цель-грант поможет») даже
# тексты на разные темы дают cosine ~0.87. Эмпирически на парафраз попадает ≥0.95,
# на «другая тема, тот же шаблон» — ~0.86–0.88. Берём 0.92 как порог суспекта.
SIMILARITY_THRESHOLD = 0.92
TOP_K = 3


def _hash_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


async def compute_embedding(text: str) -> List[float]:
    """
    Вызывает Gemini text-embedding-004 (768-dim).
    SDK синхронный — оборачиваем в to_thread, чтобы не блокировать loop.
    """
    if not settings.GEMINI_API_KEY:
        raise RuntimeError("GEMINI_API_KEY is not configured for embeddings")

    import google.generativeai as genai
    genai.configure(api_key=settings.GEMINI_API_KEY)

    def _call():
        return genai.embed_content(
            model=EMBEDDING_MODEL,
            content=text,
            task_type="SEMANTIC_SIMILARITY",
            # gemini-embedding-001 по умолчанию даёт 3072-dim; усекаем до 768,
            # чтобы укладываться в FLOAT8[768] и не раздувать БД.
            output_dimensionality=EMBEDDING_DIM,
        )

    response = await asyncio.to_thread(_call)
    embedding = response["embedding"] if isinstance(response, dict) else response.embedding
    if len(embedding) != EMBEDDING_DIM:
        raise RuntimeError(
            f"unexpected embedding dim: got {len(embedding)}, expected {EMBEDDING_DIM}"
        )
    return list(embedding)


def _cosine_top_k(
    new_vec: np.ndarray,
    rows: List[MotivationEmbedding],
    top_k: int,
    threshold: float,
) -> List[PlagiarismMatch]:
    """
    Считает cosine similarity нового вектора со всеми сохранёнными,
    возвращает top-K совпадений выше threshold.
    """
    if not rows:
        return []

    matrix = np.asarray([r.embedding for r in rows], dtype=np.float64)
    new_norm = new_vec / (np.linalg.norm(new_vec) + 1e-12)
    matrix_norms = np.linalg.norm(matrix, axis=1, keepdims=True) + 1e-12
    matrix_normed = matrix / matrix_norms
    sims = matrix_normed @ new_norm

    above = [(rows[i].application_id, float(sims[i])) for i in range(len(rows)) if sims[i] >= threshold]
    above.sort(key=lambda t: t[1], reverse=True)
    return [PlagiarismMatch(application_id=app_id, similarity=sim) for app_id, sim in above[:top_k]]


async def _load_others(
    session: AsyncSession, exclude_app_id: UUID
) -> List[MotivationEmbedding]:
    result = await session.execute(
        select(MotivationEmbedding).where(MotivationEmbedding.application_id != exclude_app_id)
    )
    return list(result.scalars().all())


async def _upsert_embedding(
    session: AsyncSession,
    app_id: UUID,
    embedding: List[float],
    text_hash: str,
) -> None:
    existing = (
        await session.execute(
            select(MotivationEmbedding).where(MotivationEmbedding.application_id == app_id)
        )
    ).scalars().first()
    if existing:
        existing.embedding = embedding
        existing.text_hash = text_hash
        existing.model_version = EMBEDDING_MODEL
    else:
        session.add(
            MotivationEmbedding(
                application_id=app_id,
                embedding=embedding,
                text_hash=text_hash,
                model_version=EMBEDDING_MODEL,
            )
        )
    await session.commit()


async def check_motivation(
    session: AsyncSession,
    application_id: UUID,
    motivation_text: str,
    threshold: float = SIMILARITY_THRESHOLD,
    top_k: int = TOP_K,
) -> Optional[PlagiarismResult]:
    """
    Полный pipeline: хеш-чек → (re)compute embedding → найти similar → сохранить.

    Возвращает PlagiarismResult или None, если текст пустой / слишком короткий
    (не имеет смысла сравнивать на 50 символов).

    Обработка ошибок: если embedding или сохранение упали — возвращаем
    PlagiarismResult с пустым matches и embedding_stored=False, **не** бросаем.
    Это сознательно: основная аналитика заявки не должна валиться из-за
    embedding-сервиса.
    """
    text = (motivation_text or "").strip()
    if len(text) < 80:
        logger.info(
            f"plagiarism: skip {application_id} — motivation text too short ({len(text)} chars)"
        )
        return None

    text_hash = _hash_text(text)

    # Идемпотентность: если для этой заявки уже сохранён тот же текст — переиспользуем embedding.
    existing = (
        await session.execute(
            select(MotivationEmbedding).where(MotivationEmbedding.application_id == application_id)
        )
    ).scalars().first()

    embedding: List[float]
    if existing and existing.text_hash == text_hash:
        embedding = list(existing.embedding)
        embedding_stored = True
    else:
        try:
            embedding = await compute_embedding(text)
        except Exception as e:
            logger.error(f"plagiarism: embedding failed for {application_id}: {e}")
            return PlagiarismResult(matches=[], threshold=threshold, embedding_stored=False)

        try:
            await _upsert_embedding(session, application_id, embedding, text_hash)
            embedding_stored = True
        except Exception as e:
            logger.error(f"plagiarism: failed to upsert embedding for {application_id}: {e}")
            embedding_stored = False

    # Сравниваем со всеми остальными.
    others = await _load_others(session, application_id)
    new_vec = np.asarray(embedding, dtype=np.float64)
    matches = _cosine_top_k(new_vec, others, top_k=top_k, threshold=threshold)

    if matches:
        logger.info(
            f"plagiarism: {application_id} has {len(matches)} match(es) "
            f"above {threshold:.2f}: "
            + ", ".join(f"{m.application_id}={m.similarity:.3f}" for m in matches)
        )

    return PlagiarismResult(
        matches=matches, threshold=threshold, embedding_stored=embedding_stored
    )


def format_warning(match: PlagiarismMatch) -> str:
    """Форматированное предупреждение для consistency_warnings."""
    short_id = str(match.application_id)[:8]
    pct = round(match.similarity * 100)
    return f"Текст мотивационного письма на {pct}% совпадает с заявкой #{short_id}"
