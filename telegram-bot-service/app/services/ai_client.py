import logging
import httpx
from app.config import settings

logger = logging.getLogger(__name__)

async def submit_career_test(answers: dict) -> list | None:
    """
    Отправляет ответы пользователя в AI-сервис и возвращает топ-3 направлений.
    """
    url = f"{settings.AI_SERVICE_BASE_URL}/api/v1/career/ai/test/submit"
    
    # Формируем payload (зависит от того, как ты реализовал ручку в AI-сервисе)
    # Предположим, он принимает dict с ключом answers
    payload = {
        "answers": answers
    }

    async with httpx.AsyncClient() as client:
        try:
            # Таймаут побольше (15-20 сек), так как вызов Gemini может занять время
            response = await client.post(url, json=payload, timeout=20.0)
            if response.status_code == 200:
                data = response.json()
                # Извлекаем список направлений из ответа AI
                directions = data.get("directions", [])
                return directions[:3]  # Берем только Топ-3
            else:
                logger.error(f"AI Service error {response.status_code}: {response.text}")
                return None
        except httpx.RequestError as e:
            logger.error(f"Network error with AI Service: {e}")
            return None