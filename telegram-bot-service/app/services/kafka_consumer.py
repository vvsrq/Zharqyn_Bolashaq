import json
import asyncio
import logging
from aiokafka import AIOKafkaConsumer
from aiogram import Bot
from aiogram.exceptions import TelegramForbiddenError

from app.config import settings
from app.services.backend_client import get_application_owner
from app.storage.link_store import get_tg_id_by_user_id, redis_client

logger = logging.getLogger(__name__)


# Real ApplicationEvent shape published by Java services:
# {
#   eventId, applicationId, eventType, actorId, actorRole,
#   fromStatus?, toStatus?, comment?, payload?, occurredAt
# }
# userId is NOT in the event — we look it up by applicationId via internal API.

def build_message_text(event_type: str, payload: dict) -> str | None:
    """Формирует текст уведомления из top-level полей ApplicationEvent."""
    app_id = payload.get("applicationId", "N/A")

    if event_type == "SUBMITTED":
        return (
            f"✅ <b>Ваша заявка #{str(app_id)[:8]} успешно принята!</b>\n"
            f"Ожидайте результатов предварительной проверки."
        )

    if event_type == "STATUS_CHANGED":
        from_status = payload.get("fromStatus") or "?"
        to_status = payload.get("toStatus") or "?"
        return (
            f"📌 <b>Статус заявки обновлён</b>\n"
            f"Был: <i>{from_status}</i>\n"
            f"Стал: <b>{to_status}</b>"
        )

    if event_type == "AI_ANALYSIS_COMPLETED":
        extra = payload.get("payload") or {}
        tier = extra.get("tier", "N/A")
        return (
            f"🤖 <b>ИИ-анализ заявки завершён</b>\n"
            f"Предварительная оценка: <b>{tier}</b>"
        )

    if event_type == "FINAL_DECISION":
        extra = payload.get("payload") or {}
        decision = extra.get("decision") or payload.get("toStatus")
        if decision == "APPROVED":
            return "🎉 <b>Поздравляем! Ваша заявка ОДОБРЕНА!</b>\nСкоро мы свяжемся для обсуждения деталей."
        reason = extra.get("reason") or payload.get("comment") or "Не указана"
        return f"😔 <b>К сожалению, по вашей заявке пришёл отказ.</b>\nПричина: {reason}"

    if event_type == "DOCUMENT_REJECTED":
        extra = payload.get("payload") or {}
        doc_name = extra.get("documentName", "Документ")
        reason = extra.get("reason") or payload.get("comment") or "Не соответствует требованиям"
        return (
            f"⚠️ <b>Документ отклонён</b>\n"
            f"Файл: {doc_name}\n"
            f"Причина: {reason}\n"
            f"Пожалуйста, зайдите на сайт и загрузите исправленную версию."
        )

    if event_type == "COMMENT_ADDED":
        comment = payload.get("comment", "")
        return f"💬 <b>Новый комментарий от куратора:</b>\n<i>«{comment}»</i>"

    return None


async def process_event(bot: Bot, payload: dict):
    event_id = payload.get("eventId")
    application_id = payload.get("applicationId")
    event_type = payload.get("eventType")

    if not all([event_id, application_id, event_type]):
        logger.warning(f"Invalid payload format: {payload}")
        return

    # 1. Идемпотентность (TTL 24 часа). Если событие уже обработано — пропускаем.
    redis_key = f"tg_event_sent:{event_id}"
    is_new = await redis_client.set(redis_key, "1", ex=86400, nx=True)
    if not is_new:
        logger.debug(f"Event {event_id} already processed. Skipping.")
        return

    # 2. ApplicationEvent не несёт userId — спрашиваем у backend по applicationId.
    owner = await get_application_owner(application_id)
    if not owner or not owner.get("userId"):
        # Заявка пропала или backend недоступен — снимаем idempotency-ключ,
        # чтобы при следующем pass получить ретрай.
        await redis_client.delete(redis_key)
        logger.warning(f"Cannot resolve owner for application {application_id}")
        return
    user_id = owner["userId"]

    # 3. Привязан ли пользователь к Telegram?
    tg_id = await get_tg_id_by_user_id(user_id)
    if not tg_id:
        return

    # 4. Текст уведомления.
    text = build_message_text(event_type, payload)
    if not text:
        return

    # 5. Шлём.
    try:
        await bot.send_message(chat_id=tg_id, text=text)
        logger.info(f"Push notification sent to {tg_id} (User {user_id}) for event {event_type}")
    except TelegramForbiddenError:
        logger.warning(f"Bot was blocked by user {tg_id}.")
    except Exception as e:
        logger.error(f"Failed to send push to {tg_id}: {e}")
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