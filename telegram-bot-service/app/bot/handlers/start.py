from aiogram import Router, html
from aiogram.types import Message
from aiogram.filters import CommandStart, CommandObject

from app.services.backend_client import consume_link_token
from app.storage.link_store import save_link

router = Router(name="start_router")

@router.message(CommandStart())
async def cmd_start(message: Message, command: CommandObject):
    # Если есть аргументы после /start (тот самый token)
    if command.args:
        token = command.args.strip()
        await message.answer("🔄 Проверяю токен привязки...")
        
        user_data = await consume_link_token(token)
        
        if user_data and user_data.get("userId"):
            # Сохраняем в Redis
            await save_link(
                tg_id=message.from_user.id,
                user_id=user_data["userId"],
                email=user_data["email"]
            )
            await message.answer(
                f"✅ <b>Аккаунт успешно привязан!</b>\n\n"
                f"Ваш профиль: <code>{html.quote(user_data['email'])}</code>\n\n"
                f"Теперь вы будете получать уведомления о статусе заявок сюда. "
                f"Используйте /status для проверки текущих заявок или /career для прохождения профориентации."
            )
        else:
            await message.answer("❌ <b>Ошибка:</b> Токен недействителен или его срок действия истёк.\n\nПожалуйста, сгенерируйте новую ссылку в личном кабинете на сайте.")
    else:
        # Обычный /start без токена
        await message.answer(
            "👋 Привет! Я бот Zharqyn Bolashaq.\n\n"
            "Чтобы я мог присылать вам статусы по заявкам, привяжите свой аккаунт. "
            "Для этого зайдите в личный кабинет на сайте и нажмите кнопку <b>«Привязать Telegram»</b>.\n\n"
            "Вы также можете пройти профориентацию прямо здесь: /career"
        )