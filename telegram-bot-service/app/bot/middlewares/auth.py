from typing import Any, Awaitable, Callable, Dict
from aiogram import BaseMiddleware
from aiogram.types import TelegramObject
from app.storage.link_store import get_user_by_tg_id, get_lang


class AuthMiddleware(BaseMiddleware):
    async def __call__(
        self,
        handler: Callable[[TelegramObject, Dict[str, Any]], Awaitable[Any]],
        event: TelegramObject,
        data: Dict[str, Any]
    ) -> Any:
        if hasattr(event, "from_user") and event.from_user:
            tg_id = event.from_user.id
            user_data = await get_user_by_tg_id(tg_id)
            lang = await get_lang(tg_id)

            data["linked_user_id"] = user_data["userId"] if user_data else None
            data["linked_email"] = user_data["email"] if user_data else None
            data["user_lang"] = lang
        else:
            data["linked_user_id"] = None
            data["linked_email"] = None
            data["user_lang"] = "ru"

        return await handler(event, data)