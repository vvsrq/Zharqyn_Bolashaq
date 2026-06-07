import json
import asyncio
import logging
from aiokafka import AIOKafkaConsumer
from aiogram import Bot
from aiogram.enums import ParseMode
from aiogram.exceptions import TelegramForbiddenError

from app.config import settings
from app.services.backend_client import get_application_owner
from app.storage.link_store import get_tg_id_by_user_id, redis_client, get_lang
from app.i18n import t

logger = logging.getLogger(__name__)


async def build_message_text(event_type: str, payload: dict, lang: str) -> str | None:
    """Формирует текст уведомления на языке пользователя."""
    app_id = str(payload.get("applicationId", "N/A"))[:8]

    if event_type == "SUBMITTED":
        return t("notif_submitted", lang, app_id=app_id)

    if event_type == "STATUS_CHANGED":
        return t("notif_status_changed", lang,
                 from_status=payload.get("fromStatus") or "?",
                 to_status=payload.get("toStatus") or "?")

    # Leak data if uncommented
    # if event_type == "AI_ANALYSIS_COMPLETED":
    #     extra = payload.get("payload") or {}
    #     return t("notif_ai_completed", lang, tier=extra.get("tier", "N/A"))

    if event_type == "FINAL_DECISION":
        extra = payload.get("payload") or {}
        decision = extra.get("decision") or payload.get("toStatus")
        if decision == "APPROVED":
            return t("notif_approved", lang)
        reason = extra.get("reason") or payload.get("comment") or "—"
        return t("notif_rejected", lang, reason=reason)

    if event_type == "DOCUMENT_REJECTED":
        extra = payload.get("payload") or {}
        return t("notif_doc_rejected", lang,
                 doc_name=extra.get("documentName", "—"),
                 reason=extra.get("reason") or payload.get("comment") or "—")

    if event_type == "COMMENT_ADDED":
        return t("notif_comment", lang, comment=payload.get("comment", ""))

    return None


async def process_event(bot: Bot, payload: dict):
    event_id = payload.get("eventId")
    application_id = payload.get("applicationId")
    event_type = payload.get("eventType")

    if not all([event_id, application_id, event_type]):
        logger.warning(f"Invalid payload format: {payload}")
        return

    # 1. Идемпотентность (TTL 24 часа)
    redis_key = f"tg_event_sent:{event_id}"
    is_new = await redis_client.set(redis_key, "1", ex=86400, nx=True)
    if not is_new:
        logger.debug(f"Event {event_id} already processed. Skipping.")
        return

    # 2. Получаем владельца заявки
    owner = await get_application_owner(application_id)
    if not owner or not owner.get("userId"):
        await redis_client.delete(redis_key)
        logger.warning(f"Cannot resolve owner for application {application_id}")
        return
    user_id = owner["userId"]

    # 3. Telegram ID
    tg_id = await get_tg_id_by_user_id(user_id)
    if not tg_id:
        return

    # 4. Язык пользователя
    lang = await get_lang(tg_id)

    # 5. Текст уведомления
    text = await build_message_text(event_type, payload, lang)
    if not text:
        return

    # 6. Отправка
    try:
        await bot.send_message(chat_id=tg_id, text=text, parse_mode=ParseMode.HTML)
        logger.info(f"Push sent to {tg_id} (User {user_id}) for event {event_type} [{lang}]")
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
        auto_offset_reset="earliest",
        enable_auto_commit=False,       # Ручной коммит после успешной обработки
        value_deserializer=lambda x: json.loads(x.decode("utf-8")) if x else {}
    )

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
            await consumer.commit()
    finally:
        await consumer.stop()