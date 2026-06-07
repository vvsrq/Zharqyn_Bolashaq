from aiogram import Router
from aiogram.types import Message
from app.i18n import t

router = Router(name="fallback_router")


@router.message()
async def fallback_handler(message: Message, user_lang: str):
    await message.answer(t("fallback", user_lang))