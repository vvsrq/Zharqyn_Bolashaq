# app/main.py
import asyncio
from contextlib import asynccontextmanager
from uuid import UUID

from fastapi import FastAPI, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.core.security import require_internal_secret
from app.schemas.plagiarism import PlagiarismResult
from app.services.analysis_runner import ApplicationNotFoundError, retry_analysis
from app.services.llm_service import AIService
from app.services.plagiarism_service import check_motivation

from app.core.config import settings
from app.core.database import get_db, engine
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

from app.consumers.rmq_consumer import start_consumer
from app.models.analysis import Base, AIAnalysisRecord
from app.models import chat as _chat_models  # noqa: F401  — регистрирует таблицы чата в Base.metadata
from app.schemas.analysis import AIAnalysisResponse
from app.api.routes import router as career_router
from app.api.admin_routes import router as admin_router
from app.core.logger import setup_logger
from app.core.rate_limit import limiter
from app.services.faq_prompts import load_kb
from app.services.safe_view import ensure_safe_view

setup_logger()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # --- Выполняется при СТАРТЕ приложения ---
    # 1. Создаем таблицы в БД (если их нет). В проде лучше использовать Alembic!
    async with engine.begin() as conn:
        await conn.execute(text("CREATE SCHEMA IF NOT EXISTS ai_analysis"))
        await conn.run_sync(Base.metadata.create_all)
        # Лёгкие idempotent-миграции для уже существующих таблиц (create_all не ALTER'ит).
        await conn.execute(text(
            "ALTER TABLE ai_analysis.manager_assist_audit "
            "ALTER COLUMN rejected_reason TYPE TEXT"
        ))

    # 1b. Накатываем view applications_safe — единственное окно в данные для NL2SQL
    try:
        await ensure_safe_view(engine)
    except Exception as e:
        # Если зависимые таблицы ещё не созданы (первый запуск без миграций Java) — не падаем,
        # но логируем, чтобы было видно. Manager assist в этом случае вернёт ошибку.
        import logging
        logging.getLogger(__name__).warning(f"applications_safe view init failed: {e}")

    # 2. Прогреваем FAQ knowledge base (читаем с диска, кладём в in-memory кэш)
    load_kb()

    # 3. Запускаем RabbitMQ консьюмер как фоновую задачу
    consumer_task = asyncio.create_task(start_consumer())

    yield  # Приложение работает...

    # --- Выполняется при ОСТАНОВКЕ приложения ---
    consumer_task.cancel()
    await engine.dispose()


# Инициализация FastAPI
app = FastAPI(
    title="Zharqyn Bolashaq AI Application Analysis Service",
    description="Microservice for AI-assisted grant application review",
    version="1.0.0",
    lifespan=lifespan
)

# Rate limiter: 30 req/min на эндпоинты с тяжёлыми LLM-вызовами
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.include_router(career_router)
app.include_router(admin_router)

@app.get("/api/v1/health")
async def health_check():
    """Проверка, что сервис жив (нужно для Kubernetes - Глава 7.4)"""
    return {
        "status": "up and running",
        "service": "ai_analysis",
        "llm_configured": bool(settings.GEMINI_API_KEY),
    }


@app.get("/api/v1/analysis/{application_id}", response_model=AIAnalysisResponse)
async def get_analysis(application_id: UUID, db: AsyncSession = Depends(get_db)):
    """
    Эндпоинт для Application Management Service (Java),
    чтобы забрать результат анализа по ID заявки.
    """
    query = select(AIAnalysisRecord).where(AIAnalysisRecord.application_id == application_id)
    result = await db.execute(query)
    record = result.scalars().first()

    if not record:
        raise HTTPException(status_code=404, detail="Analysis record not found")

    # Формируем ответ
    return AIAnalysisResponse(
        application_id=record.application_id,
        analysis_data=record.structured_output if record.structured_output else None,
        model_version=record.model_version,
        generated_at=record.generated_at,
        status=record.status
    )


@app.post(
    "/api/v1/analysis/{application_id}/plagiarism-check",
    response_model=PlagiarismResult,
    dependencies=[Depends(require_internal_secret)],
)
async def plagiarism_check(
    application_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """
    Повторный прогон проверки на уникальность для конкретной заявки.
    Читает motivation_letter из таблицы applications (общая Postgres БД),
    пересчитывает embedding и возвращает top-3 совпадений выше threshold.
    Защищён shared-secret — вызывает только Java backend.
    """
    row = (
        await db.execute(
            text(
                "SELECT motivation_letter FROM applications WHERE id = :app_id"
            ),
            {"app_id": application_id},
        )
    ).first()
    if not row:
        raise HTTPException(status_code=404, detail="application not found")

    motivation_letter = row[0] or ""
    result = await check_motivation(db, application_id, motivation_letter)
    if result is None:
        # Текст слишком короткий для осмысленного сравнения.
        return PlagiarismResult(matches=[], threshold=0.85, embedding_stored=False)
    return result


_retry_ai_service = AIService()


@app.post(
    "/api/v1/analysis/{application_id}/retry",
    response_model=AIAnalysisResponse,
    dependencies=[Depends(require_internal_secret)],
)
async def retry_analysis_endpoint(application_id: UUID):
    """
    Повторно запустить AI-анализ заявки. Перезаписывает analysis_results.
    Дёргается review-service'ом, когда reviewer/админ нажимает «Обновить»
    на карточке AI Assistant.

    Возвращает свежий AIAnalysisResponse — даже если status=FAILED, чтобы
    клиент мог отрисовать сообщение «не получилось, повторите позже».
    """
    try:
        record = await retry_analysis(application_id, _retry_ai_service)
    except ApplicationNotFoundError:
        raise HTTPException(status_code=404, detail="application not found")

    return AIAnalysisResponse(
        application_id=record.application_id,
        analysis_data=record.structured_output if record.structured_output else None,
        model_version=record.model_version,
        generated_at=record.generated_at,
        status=record.status,
    )
