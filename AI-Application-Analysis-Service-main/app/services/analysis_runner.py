"""
Прямой запуск AI-анализа по application_id (минуя RabbitMQ).
Используется retry endpoint'ом, когда reviewer/админ хочет повторить
анализ — например, после того как Gemini-квота восстановилась
и предыдущий прогон сохранил status=FAILED.

Зеркалит логику consumers/rmq_consumer.py::process_message, но
читает essay/motivation напрямую из таблицы applications.
"""
from __future__ import annotations

import logging
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.models.analysis import AIAnalysisRecord
from app.services.application_context import (
    ApplicationNotFoundError,  # re-exported for callers
    load_application_context,
)
from app.services.llm_service import AIService
from app.services.plagiarism_service import check_motivation, format_warning
from app.services.text_processor import TextProcessor

logger = logging.getLogger(__name__)

__all__ = ["retry_analysis", "ApplicationNotFoundError"]


async def _save_result(
    db: AsyncSession,
    application_id: UUID,
    status: str,
    structured_output: dict | None = None,
) -> AIAnalysisRecord:
    existing = (
        await db.execute(
            select(AIAnalysisRecord).where(AIAnalysisRecord.application_id == application_id)
        )
    ).scalars().first()

    if existing:
        existing.status = status
        existing.model_version = settings.GEMINI_MODEL
        existing.structured_output = structured_output
        record = existing
    else:
        record = AIAnalysisRecord(
            application_id=application_id,
            structured_output=structured_output,
            model_version=settings.GEMINI_MODEL,
            status=status,
        )
        db.add(record)

    await db.commit()
    await db.refresh(record)
    return record


async def retry_analysis(application_id: UUID, ai_service: AIService) -> AIAnalysisRecord:
    """
    Прогоняет AI-анализ заново и перезаписывает analysis_results.
    На любом этапе ошибки (Gemini quota / network / parse) пишем status=FAILED.
    Возвращает финальный record (SUCCESS или FAILED).
    """
    # Сначала загружаем контекст и помечаем PROCESSING.
    async with AsyncSessionLocal() as db:
        context = await load_application_context(db, application_id)
        await _save_result(db, application_id, status="PROCESSING")

    context.essay = TextProcessor.sanitize(context.essay)
    context.motivation_letter = TextProcessor.sanitize(context.motivation_letter)
    clean_motivation = context.motivation_letter

    try:
        ai_result = await ai_service.analyze_application(context)
    except Exception as e:
        logger.error(f"[retry] Gemini analysis failed for {application_id}: {e}")
        async with AsyncSessionLocal() as db:
            return await _save_result(db, application_id, status="FAILED")

    # Plagiarism — best-effort, ошибки не валят сохранение.
    try:
        async with AsyncSessionLocal() as plagiarism_db:
            plagiarism = await check_motivation(plagiarism_db, application_id, clean_motivation)
            if plagiarism and plagiarism.matches:
                warnings = list(ai_result.consistency_warnings or [])
                warnings.extend(format_warning(m) for m in plagiarism.matches)
                ai_result.consistency_warnings = warnings
    except Exception as e:
        logger.warning(f"[retry] plagiarism check failed for {application_id}: {e}")

    async with AsyncSessionLocal() as db:
        return await _save_result(
            db,
            application_id,
            status="SUCCESS",
            structured_output=ai_result.model_dump(),
        )
