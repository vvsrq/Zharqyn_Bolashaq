from aiogram import Router
from aiogram.types import Message
from aiogram.filters import Command

from app.config import settings

BASE_URL=settings.BASE_URL

router = Router(name="help_router")

@router.message(Command("help"))
async def cmd_help(message: Message):
    text = (
        "🤖 <b>Помощник Zharqyn Bolashaq</b>\n\n"
        "Доступные команды:\n"
        "🔹 /start — привязка аккаунта (нужна специальная ссылка с сайта)\n"
        "🔹 /status — посмотреть статусы текущих заявок\n"
        "🔹 /career — пройти быстрый профориентационный тест с ИИ\n"
        "🔹 /help — показать это сообщение\n\n"
        f"🌐 <a href='{BASE_URL}'>Перейти на официальный сайт</a>"
    )
    await message.answer(text, disable_web_page_preview=True)