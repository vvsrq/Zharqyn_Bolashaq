# app/consumers/rmq_consumer.py
import json
import logging
import asyncio
from aio_pika import connect_robust, IncomingMessage
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.services.text_processor import TextProcessor
from app.services.llm_service import AIService
from app.models.analysis import AIAnalysisRecord

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

ai_service = AIService()


async def process_message(message: IncomingMessage):
    """
    Эта функция вызывается каждый раз, когда приходит новое сообщение от Java-сервиса
    """
    async with message.process():  # Автоматически отправляет ACK в RabbitMQ при успехе
        application_id = None
        try:
            # 1. Читаем данные из сообщения
            body = json.loads(message.body.decode())
            application_id = body.get("application_id")
            essay_text = body.get("essay_text", "")
            motivation_text = body.get("motivation_text", "")

            logger.info(f"[START] Получена заявка на ИИ-анализ: {application_id}")

            # 2. Очистка текста (Глава 5.3.3)
            clean_essay = TextProcessor.sanitize(essay_text)
            clean_motivation = TextProcessor.sanitize(motivation_text)

            # 3. Отправка в Gemini (Глава 5.3.3)
            ai_result = await ai_service.analyze_application(clean_essay, clean_motivation)

            # 4. Сохранение в PostgreSQL (Глава 5.3.4 и 6.6)
            async with AsyncSessionLocal() as db:
                new_record = AIAnalysisRecord(
                    application_id=application_id,
                    structured_output=ai_result.model_dump(),  # Pydantic конвертируем в dict для JSONB
                    model_version="gemini-2.5-flash",
                    status="SUCCESS"
                )
                db.add(new_record)
                await db.commit()

            logger.info(f"[SUCCESS] Анализ завершен и сохранен для: {application_id}")

        except Exception as e:
            logger.error(f"[ERROR] Ошибка при обработке {application_id}: {str(e)}")
            # Fallback: записываем статус FAILED, чтобы ревьюер знал, что ИИ не справился (Глава 6.6)
            if application_id:
                try:
                    async with AsyncSessionLocal() as db:
                        failed_record = AIAnalysisRecord(
                            application_id=application_id,
                            model_version="gemini-2.5-flash",
                            status="FAILED"
                        )
                        db.add(failed_record)
                        await db.commit()
                except Exception as db_error:
                    logger.error(f"Не удалось сохранить статус FAILED в БД: {str(db_error)}")


async def start_consumer():
    """
    Подключается к RabbitMQ и начинает слушать очередь 'analysis.requests'
    """
    try:
        connection = await connect_robust(settings.RABBITMQ_URL)
        channel = await connection.channel()

        # Объявляем очередь (на случай если Java ее еще не создала)
        queue = await channel.declare_queue("analysis.requests", durable=True)

        logger.info("🐰 RabbitMQ Consumer запущен. Ждем сообщения...")
        await queue.consume(process_message)

        # Держим соединение открытым
        await asyncio.Future()
    except Exception as e:
        logger.error(f"Ошибка подключения к RabbitMQ: {e}")