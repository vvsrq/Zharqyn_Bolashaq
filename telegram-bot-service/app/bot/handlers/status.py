from aiogram import Router, html
from aiogram.types import Message
from aiogram.filters import Command

from app.services.backend_client import get_user_applications
from app.config import settings

BASE_URL=settings.BASE_URL

router = Router(name="status_router")

@router.message(Command("status"))
async def cmd_status(message: Message, linked_user_id: str | None):
    # Проверка из middleware: привязан ли аккаунт
    if not linked_user_id:
        await message.answer(
            "🔒 <b>Сначала привяжите аккаунт!</b>\n\n"
            "Зайдите в личный кабинет на сайте Zharqyn Bolashaq и нажмите кнопку «Привязать Telegram»."
        )
        return

    await message.answer("🔄 Проверяю ваши заявки...")
    
    apps = await get_user_applications(linked_user_id)
    
    if apps is None:
        await message.answer("❌ Произошла ошибка при обращении к серверу. Попробуйте позже.")
        return
        
    if len(apps) == 0:
        await message.answer(
            "У вас пока нет активных заявок.\n\n"
            "Вы можете подать заявку на нашем сайте или пройти профориентацию прямо здесь: /career"
        )
        return

    # Рендерим список заявок
    response_text = "📋 <b>Ваши заявки:</b>\n\n"
    for app in apps:
        app_id = app.get('id', 'N/A')
        status = app.get('status', 'UNKNOWN')
        program = app.get('programName', 'Стипендиальная программа')
        
        # Перевод статусов для красоты (можно расширить)
        status_emoji = {
            "DRAFT": "📝",
            "SUBMITTED": "📨",
            "UNDER_REVIEW": "🔍",
            "APPROVED": "🎉",
            "REJECTED": "❌"
        }.get(status, "📌")
        
        response_text += (
            f"ID: <code>{app_id}</code>\n"
            f"Программа: {html.quote(program)}\n"
            f"Статус: {status_emoji} <b>{status}</b>\n"
            f"└ <a href='{BASE_URL}/profile/applications/{app_id}'>Открыть на сайте</a>\n\n"
        )

    await message.answer(response_text, disable_web_page_preview=True)