from aiogram import Router
from aiogram.types import Message
from aiogram.filters import Command
from app.config import settings
from app.i18n import t

BASE_URL = settings.BASE_URL
router = Router(name="help_router")


@router.message(Command("help"))
async def cmd_help(message: Message, user_lang: str):
    await message.answer(t("help_text", user_lang, base_url=BASE_URL), disable_web_page_preview=True)