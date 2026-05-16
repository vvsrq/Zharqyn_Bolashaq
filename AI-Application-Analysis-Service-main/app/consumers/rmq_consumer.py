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
            # 1. Читаем данные из сообщения
            body = json.loads(message.body.decode())
            raw_application_id = body.get("application_id")
            application_id = UUID(str(raw_application_id))
            essay_text = body.get("essay_text", "")
            motivation_text = body.get("motivation_text", "")

            logger.info(f"[START] Получена заявка на ИИ-анализ: {application_id}")

            # 2. Очистка текста (Глава 5.3.3)
            clean_essay = TextProcessor.sanitize(essay_text)
            clean_motivation = TextProcessor.sanitize(motivation_text)

            # 3. Структурированный контекст (ent_score / gpa / achievements / social_status / region) —
            # без него LLM ставил всё в 0 и помечал поля как missing.
            structured_context = {
                "ent_score": body.get("ent_score"),
                "ent_profile": body.get("ent_profile"),
                "gpa": body.get("gpa"),
                "school_name": body.get("school_name"),
                "graduation_year": body.get("graduation_year"),
                "social_status": body.get("social_status"),
                "region_of_residence": body.get("region_of_residence"),
                "city": body.get("city"),
                "nationality": body.get("nationality"),
                "achievements": body.get("achievements") or [],
            }

            # 4. Отправка в Gemini (Глава 5.3.3)
            ai_result = await ai_service.analyze_application(
                clean_essay, clean_motivation, structured_context
            )

            # 3b. Plagiarism check для мотивашки (ТЗ Этап 3 / Задача C).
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
                    model_version="gemini-1.5-flash",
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
                            model_version="gemini-1.5-flash",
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
