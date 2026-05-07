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


async def get_user_applications(user_id: str) -> list | None:
    """
    Запрашивает список заявок пользователя.
    """
    url = f"{settings.BACKEND_BASE_URL}/api/v1/applications/me"
    headers = {
        "X-Internal-Secret": settings.APP_INTERNAL_SECRET,
        "X-User-Id": user_id
    }

    async with httpx.AsyncClient() as client:
        try:
            response = await client.get(url, headers=headers, timeout=5.0)
            if response.status_code == 200:
                return response.json()
            else:
                logger.error(f"Backend error {response.status_code}")
                return None
        except httpx.RequestError as e:
            logger.error(f"Network error: {e}")
            return None


async def create_draft_application(user_id: str, data: dict) -> str | None:
    """
    Создает черновик заявки через Backend.
    """
    url = f"{settings.BACKEND_BASE_URL}/api/v1/applications/telegram-draft"
    headers = {
        "X-Internal-Secret": settings.APP_INTERNAL_SECRET,
        "X-User-Id": user_id
    }

    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(url, json=data, headers=headers, timeout=10.0)
            if response.status_code in (200, 201):
                result = response.json()
                return result.get("applicationId")
            else:
                logger.error(f"Failed to create draft: {response.status_code}")
                return None
        except httpx.RequestError as e:
            logger.error(f"Network error: {e}")
            return None