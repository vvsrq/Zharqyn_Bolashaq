import json
import asyncio
import logging
from aiokafka import AIOKafkaConsumer
from aiogram import Bot
from aiogram.exceptions import TelegramForbiddenError

from app.config import settings
from app.storage.link_store import get_tg_id_by_user_id, redis_client

logger = logging.getLogger(__name__)

def build_message_text(event_type: str, data: dict) -> str | None:
    """Формирует текст сообщения в зависимости от типа события."""
    if event_type == "SUBMITTED":
        app_id = data.get("applicationId", "N/A")
        return f"✅ <b>Ваша заявка #{app_id} успешно принята!</b>\nОжидайте результатов предварительной проверки."
        
    elif event_type == "STATUS_CHANGED":
        old_status = data.get("oldStatus", "?")
        new_status = data.get("newStatus", "?")
        return f"📌 <b>Статус заявки обновлен</b>\nБыл: <i>{old_status}</i>\nСтал: <b>{new_status}</b>"
        
    elif event_type == "AI_ANALYSIS_COMPLETED":
        tier = data.get("tier", "N/A")
        return f"🤖 <b>ИИ-анализ вашей заявки завершен</b>\nПредварительная оценка: <b>{tier}</b>"
        
    elif event_type == "FINAL_DECISION":
        decision = data.get("decision")
        if decision == "APPROVED":
            return "🎉 <b>Поздравляем! Ваша заявка ОДОБРЕНА!</b>\nСкоро мы свяжемся с вами для обсуждения деталей."
        else:
            reason = data.get("reason", "Не указана")
            return f"😔 <b>К сожалению, по вашей заявке пришел отказ.</b>\nПричина: {reason}"
            
    elif event_type == "DOCUMENT_REJECTED":
        doc_name = data.get("documentName", "Документ")
        reason = data.get("reason", "Не соответствует требованиям")
        return f"⚠️ <b>Внимание: документ отклонен</b>\nФайл: {doc_name}\nПричина: {reason}\nПожалуйста, зайдите на сайт и загрузите исправленную версию."
        
    elif event_type == "COMMENT_ADDED":
        comment = data.get("comment", "")
        return f"💬 <b>Новый комментарий от куратора:</b>\n<i>«{comment}»</i>"
        
    # RECOMMENDATION_GIVEN и прочие системные эвенты просто игнорируем
    return None

async def process_event(bot: Bot, payload: dict):
    event_id = payload.get("eventId")
    user_id = payload.get("userId")
    event_type = payload.get("eventType")
    event_data = payload.get("eventData", {})

    if not all([event_id, user_id, event_type]):
        logger.warning(f"Invalid payload format: {payload}")
        return

    # 1. Проверка на идемпотентность (TTL 24 часа)
    # Если ключ уже есть в Redis - set вернет None, значит эвент уже обрабатывали
    redis_key = f"tg_event_sent:{event_id}"
    is_new = await redis_client.set(redis_key, "1", ex=86400, nx=True)
    if not is_new:
        logger.debug(f"Event {event_id} already processed. Skipping.")
        return

    # 2. Ищем привязанный Telegram ID
    tg_id = await get_tg_id_by_user_id(user_id)
    if not tg_id:
        # Пользователь не привязал Telegram, игнорим
        return

    # 3. Формируем текст
    text = build_message_text(event_type, event_data)
    if not text:
        return

    # 4. Отправляем сообщение
    try:
        await bot.send_message(chat_id=tg_id, text=text)
        logger.info(f"Push notification sent to {tg_id} (User {user_id}) for event {event_type}")
    except TelegramForbiddenError:
        logger.warning(f"Bot was blocked by user {tg_id}. Marking as dormant (Optional).")
        # Тут можно удалить привязку или пометить ее как неактивную
    except Exception as e:
        logger.error(f"Failed to send push to {tg_id}: {e}")
        # Удаляем ключ идемпотентности, чтобы при ретрае сообщение ушло
        await redis_client.delete(redis_key)

async def start_kafka_consumer(bot: Bot):
    """Фоновая задача для прослушивания Kafka"""
    consumer = AIOKafkaConsumer(
        settings.KAFKA_EVENTS_TOPIC,
        bootstrap_servers=settings.KAFKA_BOOTSTRAP_SERVERS,
        group_id=settings.KAFKA_CONSUMER_GROUP,
        auto_offset_reset='earliest', # При первом запуске читаем с начала (что не обработали)
        enable_auto_commit=True,
        value_deserializer=lambda x: json.loads(x.decode('utf-8')) if x else {}
    )

    # Защита от падения при старте (если Kafka еще не поднялась в Docker)
    while True:
        try:
            await consumer.start()
            logger.info("✅ Kafka consumer connected and listening...")
            break
        except Exception as e:
            logger.error(f"Kafka connection failed: {e}. Retrying in 5 seconds...")
            await asyncio.sleep(5)

    try:
        async for msg in consumer:
            payload = msg.value
            if isinstance(payload, dict):
                await process_event(bot, payload)
    finally:
        await consumer.stop()