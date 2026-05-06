from aiogram import Router
from aiogram.types import Message
from aiogram.filters import Command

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
        "🌐 <a href='https://your-domain.kz'>Перейти на официальный сайт</a>"
    )
    await message.answer(text, disable_web_page_preview=True)