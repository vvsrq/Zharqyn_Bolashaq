from aiogram import Router, html
from aiogram.types import Message
from aiogram.filters import CommandStart, CommandObject

from app.services.backend_client import consume_link_token
from app.storage.link_store import save_link
from app.bot.handlers.lang import get_start_lang_kb
from app.i18n import t

router = Router(name="start_router")


@router.message(CommandStart())
async def cmd_start(message: Message, command: CommandObject, user_lang: str):
    if command.args:
        # Привязка аккаунта по токену
        token = command.args.strip()
        await message.answer(t("checking_token", user_lang))

        user_data = await consume_link_token(token)

        if user_data and user_data.get("userId"):
            await save_link(
                tg_id=message.from_user.id,
                user_id=user_data["userId"],
                email=user_data["email"]
            )
            await message.answer(
                t("account_linked", user_lang, email=html.quote(user_data["email"]))
            )
        else:
            await message.answer(t("token_invalid", user_lang))
    else:
        # Первый вход — показываем мультиязычное приветствие с выбором языка
        await message.answer(
            t("lang_greeting", "ru"),   # ключ одинаков во всех 3, содержит все 3 языка сразу
            reply_markup=get_start_lang_kb()
        )