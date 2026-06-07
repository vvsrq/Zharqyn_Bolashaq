from aiogram import Router
from aiogram.types import Message
from aiogram.filters import Command

from app.services.backend_client import get_user_applications
from app.config import settings
from app.i18n import t

BASE_URL = settings.BASE_URL
router = Router(name="status_router")


@router.message(Command("status"))
async def cmd_status(message: Message, linked_user_id: str | None, linked_email: str | None, user_lang: str):
    if not linked_user_id:
        await message.answer(t("status_not_linked", user_lang))
        return

    await message.answer(t("status_checking", user_lang))
    apps = await get_user_applications(linked_user_id, linked_email or "")

    if apps is None:
        await message.answer(t("status_server_error", user_lang))
        return

    if len(apps) == 0:
        await message.answer(t("status_no_apps", user_lang))
        return

    response_text = t("status_header", user_lang)
    for app in apps:
        app_id = app.get("id", "N/A")
        status = app.get("status", "UNKNOWN")
        program = app.get("programName", "Стипендиальная программа")

        status_emoji = {
            "DRAFT": "📝", "SUBMITTED": "📨", "UNDER_REVIEW": "🔍",
            "APPROVED": "🎉", "REJECTED": "❌"
        }.get(status, "📌")

        open_label = t("status_open", user_lang)
        response_text += (
            f"ID: <code>{app_id}</code>\n"
            f"{program}\n"
            f"Статус: {status_emoji} <b>{status}</b>\n"
            f"└ <a href='{BASE_URL}/profile/applications/{app_id}'>{open_label}</a>\n\n"
        )

    await message.answer(response_text, disable_web_page_preview=True)