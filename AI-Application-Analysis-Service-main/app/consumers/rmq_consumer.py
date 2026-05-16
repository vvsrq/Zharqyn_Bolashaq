# app/consumers/rmq_consumer.py
import asyncio
import json
import logging
from uuid import UUID

from aio_pika import connect_robust, IncomingMessage
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.models.analysis import AIAnalysisRecord
from app.services.application_context import (
    ApplicationNotFoundError,
    load_application_context,
)
from app.services.text_processor import TextProcessor
from app.services.llm_service import AIService
from app.services.plagiarism_service import check_motivation, format_warning

logger = logging.getLogger(__name__)

ai_service = AIService()


async def _save_result(
    db: AsyncSession,
    application_id: UUID,
    status: str,
    model_version: str,
    structured_output: dict | None = None,
):
    existing_record = (
        await db.execute(
            select(AIAnalysisRecord).where(AIAnalysisRecord.application_id == application_id)
        )
    ).scalars().first()

    if existing_record:
        existing_record.status = status
        existing_record.model_version = model_version
        existing_record.structured_output = structured_output
    else:
        db.add(
            AIAnalysisRecord(
                application_id=application_id,
                structured_output=structured_output,
                model_version=model_version,
                status=status,
            )
        )

    await db.commit()


async def process_message(message: IncomingMessage):
    """
    Эта функция вызывается каждый раз, когда приходит новое сообщение от Java-сервиса
    """
    async with message.process():  # Автоматически отправляет ACK в RabbitMQ при успехе
        application_id = None
        try:
            # 1. Читаем application_id из сообщения. Тексты и структурные поля
            # подтягиваем из БД — это единственный источник правды (Kafka-событие
            # может прийти позже, чем юзер дописал заявку).
            body = json.loads(message.body.decode())
            raw_application_id = body.get("application_id")
            application_id = UUID(str(raw_application_id))

            logger.info(f"[START] Получена заявка на ИИ-анализ: {application_id}")

            # 2. Полный контекст из БД (essay, motivation, ent_score, gpa, social_status, achievements...)
            async with AsyncSessionLocal() as ctx_db:
                context = await load_application_context(ctx_db, application_id)

            # 3. Sanitize свободного текста перед промптом
            context.essay = TextProcessor.sanitize(context.essay)
            context.motivation_letter = TextProcessor.sanitize(context.motivation_letter)
            clean_motivation = context.motivation_letter

            # 4. Отправка в Gemini
            ai_result = await ai_service.analyze_application(context)

            # 4b. Plagiarism check для мотивашки (ТЗ Этап 3 / Задача C).
            # Падения embedding-сервиса не должны блокировать сохранение анализа.
            async with AsyncSessionLocal() as plagiarism_db:
                try:
                    plagiarism = await check_motivation(
                        plagiarism_db, application_id, clean_motivation
                    )
                    if plagiarism and plagiarism.matches:
                        warnings = list(ai_result.consistency_warnings or [])
                        warnings.extend(format_warning(m) for m in plagiarism.matches)
                        ai_result.consistency_warnings = warnings
                except Exception as e:
                    logger.warning(
                        f"plagiarism check failed for {application_id}, continuing: {e}"
                    )

            # 4. Сохранение в PostgreSQL (Глава 5.3.4 и 6.6)
            async with AsyncSessionLocal() as db:
                await _save_result(
                    db=db,
                    application_id=application_id,
                    structured_output=ai_result.model_dump(),
                    model_version=settings.GEMINI_MODEL,
                    status="SUCCESS",
                )

            logger.info(f"[SUCCESS] Анализ завершен и сохранен для: {application_id}")

        except Exception as e:
            logger.error(f"[ERROR] Ошибка при обработке {application_id}: {str(e)}")
            # Fallback: записываем статус FAILED, чтобы ревьюер знал, что ИИ не справился (Глава 6.6)
            if application_id:
                try:
                    async with AsyncSessionLocal() as db:
                        await _save_result(
                            db=db,
                            application_id=application_id,
                            model_version=settings.GEMINI_MODEL,
                            status="FAILED",
                        )
                except Exception as db_error:
                    logger.error(f"Не удалось сохранить статус FAILED в БД: {str(db_error)}")


async def start_consumer():
    """
    Подключается к RabbitMQ и начинает слушать очередь 'analysis.requests'
    """
    while True:
        try:
            connection = await connect_robust(settings.RABBITMQ_URL)
            channel = await connection.channel()

            # Объявляем очередь (на случай если Java ее еще не создала)
            queue = await channel.declare_queue("analysis.requests", durable=True)

            logger.info("RabbitMQ consumer started. Waiting for messages...")
            await queue.consume(process_message)

            # Держим соединение открытым
            await asyncio.Future()
        except asyncio.CancelledError:
            raise
        except Exception as e:
            logger.error(f"RabbitMQ connection error: {e}. Retrying in 5 seconds...")
            await asyncio.sleep(5)
