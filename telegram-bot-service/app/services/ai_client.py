import logging
import httpx
from app.config import settings

logger = logging.getLogger(__name__)

async def submit_career_test(answers: dict, language: str = "ru") -> dict | None:
    """
    Отправляет ответы пользователя в AI-сервис и возвращает полный результат с направлениями и summary.
    """
    url = f"{settings.AI_SERVICE_BASE_URL}/api/v1/career/ai/test/submit"
    
    payload = {
        "answers": answers,
        "language": language
    }

    async with httpx.AsyncClient() as client:
        try:
            # Таймаут побольше (15-20 сек), так как вызов Gemini может занять время
            response = await client.post(url, json=payload, timeout=20.0)
            if response.status_code == 200:
                data = response.json()
                # Извлекаем список направлений из ответа AI
                directions = data.get("directions", [])
                summary = data.get("summary_for_user", "")
                
                if not directions:
                    logger.warning(f"AI Service returned empty directions list. Full response: {data}")
                    return None
                
                logger.info(f"AI Service returned {len(directions)} directions")
                logger.debug(f"AI Response: directions={len(directions)}, summary={summary[:50] if summary else 'empty'}")
                
                # Возвращаем полный результат с топ-3 направлениями
                return {
                    "directions": directions[:3],
                    "summary_for_user": summary
                }
            else:
                logger.error(f"AI Service error {response.status_code}: {response.text}")
                return None
        except httpx.RequestError as e:
            logger.error(f"Network error with AI Service: {e}")
            return None
        except ValueError as e:
            logger.error(f"Failed to parse AI Service response: {e}")
            return None