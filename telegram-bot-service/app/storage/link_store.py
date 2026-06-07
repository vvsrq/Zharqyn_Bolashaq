import json
import logging
from redis.asyncio import Redis
from app.config import settings

logger = logging.getLogger(__name__)

# Инициализация асинхронного клиента Redis
redis_client = Redis.from_url(settings.REDIS_URL, decode_responses=True)

async def save_link(tg_id: int, user_id: str, email: str) -> None:
    """Сохраняет маппинг между Telegram ID и User ID платформы."""
    data = {
        "userId": user_id,
        "email": email
    }
    # Прямой индекс (чтобы бот знал, кто ему пишет)
    await redis_client.set(f"tg_user_link:{tg_id}", json.dumps(data))
    # Обратный индекс (чтобы Kafka-consumer знал, куда слать пуш по user_id)
    await redis_client.set(f"tg_user_by_userid:{user_id}", str(tg_id))
    logger.info(f"Linked Telegram {tg_id} to User {user_id} ({email})")

async def get_user_by_tg_id(tg_id: int) -> dict | None:
    """Возвращает данные пользователя по его Telegram ID."""
    data_str = await redis_client.get(f"tg_user_link:{tg_id}")
    if data_str:
        return json.loads(data_str)
    return None

async def get_tg_id_by_user_id(user_id: str) -> int | None:
    """Возвращает Telegram ID по User ID платформы (для пушей)."""
    tg_id_str = await redis_client.get(f"tg_user_by_userid:{user_id}")
    if tg_id_str:
        return int(tg_id_str)
    return None


async def save_lang(tg_id: int, lang: str) -> None:
    """Сохраняет выбранный пользователем язык (ru / kz / en)."""
    await redis_client.set(f"tg_user_lang:{tg_id}", lang)


async def get_lang(tg_id: int) -> str:
    """Возвращает язык пользователя. По умолчанию — 'ru'."""
    lang = await redis_client.get(f"tg_user_lang:{tg_id}")
    return lang if lang in ("ru", "kz", "en") else "ru"