import logging
import httpx
from app.config import settings

logger = logging.getLogger(__name__)


async def consume_link_token(token: str) -> dict | None:
    """
    Отправляет токен на бэкенд для проверки и "сжигания".
    """
    url = f"{settings.BACKEND_BASE_URL}/api/v1/internal/telegram/consume-token"
    headers = {"X-Internal-Secret": settings.APP_INTERNAL_SECRET}
    params = {"token": token}

    async with httpx.AsyncClient() as client:
        try:
            response = await client.get(url, headers=headers, params=params, timeout=5.0)
            if response.status_code == 200:
                data = response.json()
                return {"userId": data.get("userId"), "email": data.get("email")}
            elif response.status_code in (400, 404):
                logger.warning(f"Invalid or expired token used: {token}")
                return None
            else:
                logger.error(f"Backend error {response.status_code}")
                return None
        except httpx.RequestError as e:
            logger.error(f"Network error: {e}")
            return None


async def get_user_applications(user_id: str, user_email: str = "") -> list | None:
    """
    Ходим напрямую в application-service (минуя gateway — у бота нет JWT).
    application-service принимает X-User-Id + X-User-Email + X-Internal-Secret.
    """
    url = f"{settings.APPLICATION_SERVICE_URL}/api/v1/applications/me"
    headers = {
        "X-Internal-Secret": settings.APP_INTERNAL_SECRET,
        "X-User-Id": user_id,
        "X-User-Email": user_email,
        "X-User-Roles": "ROLE_USER",
    }

    async with httpx.AsyncClient() as client:
        try:
            response = await client.get(url, headers=headers, timeout=5.0)
            if response.status_code == 200:
                return response.json()
            else:
                logger.error(f"Backend error {response.status_code}: {response.text}")
                return None
        except httpx.RequestError as e:
            logger.error(f"Network error: {e}")
            return None


async def get_application_owner(application_id: str) -> dict | None:
    """
    Возвращает {userId, userEmail} для заявки.
    Используется Kafka consumer'ом — ApplicationEvent несёт только applicationId,
    а для пуша в Telegram нужен userId, привязанный к chat_id в Redis.

    Ходим напрямую в application-service, минуя gateway — internal endpoint
    не должен быть exposed на публичной поверхности.
    """
    url = f"{settings.APPLICATION_SERVICE_URL}/api/v1/internal/applications/{application_id}/owner"
    headers = {"X-Internal-Secret": settings.APP_INTERNAL_SECRET}

    async with httpx.AsyncClient() as client:
        try:
            response = await client.get(url, headers=headers, timeout=5.0)
            if response.status_code == 200:
                return response.json()
            elif response.status_code == 404:
                logger.warning(f"Application {application_id} not found when looking up owner")
                return None
            else:
                logger.error(f"owner lookup failed: {response.status_code} for app={application_id}")
                return None
        except httpx.RequestError as e:
            logger.error(f"Network error during owner lookup: {e}")
            return None


async def create_draft_application(user_id: str, user_email: str) -> str | None:
    """
    Создаёт черновик заявки напрямую через application-service (минуя gateway).
    Gateway требует Bearer JWT, которого у бота нет — ходим напрямую через
    internal auth: X-User-Id + X-User-Email + X-User-Roles + X-Internal-Secret.
    Возвращает ID созданной заявки или None при ошибке.
    """
    url = f"{settings.APPLICATION_SERVICE_URL}/api/v1/applications"
    headers = {
        "X-Internal-Secret": settings.APP_INTERNAL_SECRET,
        "X-User-Id": user_id,
        "X-User-Email": user_email,
        "X-User-Roles": "ROLE_USER",
    }

    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(url, headers=headers, timeout=10.0)
            if response.status_code in (200, 201):
                result = response.json()
                # ApplicationSummaryResponse возвращает поле "id"
                return str(result.get("id"))
            else:
                logger.error(f"Failed to create draft: {response.status_code} — {response.text}")
                return None
        except httpx.RequestError as e:
            logger.error(f"Network error: {e}")
            return None
