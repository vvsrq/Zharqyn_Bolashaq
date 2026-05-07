from typing import Any, Awaitable, Callable, Dict
from aiogram import BaseMiddleware
from aiogram.types import TelegramObject, Message
from app.storage.link_store import get_user_by_tg_id

class AuthMiddleware(BaseMiddleware):
    async def __call__(
        self,
        handler: Callable[[TelegramObject, Dict[str, Any]], Awaitable[Any]],
        event: TelegramObject,
        data: Dict[str, Any]
    ) -> Any:
        # Проверяем, есть ли пользователь в событии (сообщение, колбэк)
        if hasattr(event, "from_user") and event.from_user:
            tg_id = event.from_user.id
            user_data = await get_user_by_tg_id(tg_id)
            
            # Инжектим в контекст (data)
            data["linked_user_id"] = user_data["userId"] if user_data else None
            data["linked_email"] = user_data["email"] if user_data else None
        else:
            data["linked_user_id"] = None
            data["linked_email"] = None

        return await handler(event, data)