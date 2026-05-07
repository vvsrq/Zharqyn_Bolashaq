from aiogram import Router
from aiogram.types import Message

router = Router(name="fallback_router")

@router.message()
async def fallback_handler(message: Message):
    await message.answer(
        "Я пока не умею поддерживать свободный разговор 😔\n\n"
        "Используйте команды из меню:\n"
        "👉 /status — статус заявок\n"
        "👉 /career — профориентация\n"
        "👉 /help — справка"
    )
    