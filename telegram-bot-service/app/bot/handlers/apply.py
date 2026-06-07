from aiogram import Router
from aiogram.types import Message
from aiogram.filters import Command
from aiogram.fsm.context import FSMContext

from app.bot.states.apply import ApplyWizard
from app.services.backend_client import get_user_applications, create_draft_application
from app.config import settings
from app.i18n import t

BASE_URL = settings.BASE_URL
router = Router(name="apply_router")


@router.message(Command("apply"))
async def cmd_apply(message: Message, state: FSMContext, linked_user_id: str | None, linked_email: str | None, user_lang: str):
    if not linked_user_id:
        await message.answer(t("apply_not_linked", user_lang))
        return

    await message.answer(t("apply_checking", user_lang))
    apps = await get_user_applications(linked_user_id, linked_email or "")

    if apps:
        drafts = [app for app in apps if app.get("status") == "DRAFT"]
        if drafts:
            draft_id = drafts[0].get("id")
            await message.answer(
                t("apply_draft_exists", user_lang, base_url=BASE_URL, draft_id=draft_id),
                disable_web_page_preview=True
            )
            return

    # Сохраняем язык в FSM чтобы в следующих шагах иметь доступ
    await state.update_data(lang=user_lang)
    await state.set_state(ApplyWizard.full_name)
    await message.answer(t("apply_wizard_intro", user_lang))


@router.message(ApplyWizard.full_name)
async def process_full_name(message: Message, state: FSMContext):
    data = await state.get_data()
    lang = data.get("lang", "ru")
    if not message.text or not message.text.strip():
        await message.answer(t("apply_text_only", lang))
        return
    await state.update_data(full_name=message.text.strip())
    await state.set_state(ApplyWizard.region)
    await message.answer(t("apply_step2", lang))


@router.message(ApplyWizard.region)
async def process_region(message: Message, state: FSMContext):
    data = await state.get_data()
    lang = data.get("lang", "ru")
    if not message.text or not message.text.strip():
        await message.answer(t("apply_text_only", lang))
        return
    await state.update_data(region=message.text.strip())
    await state.set_state(ApplyWizard.gpa)
    await message.answer(t("apply_step3", lang))


@router.message(ApplyWizard.gpa)
async def process_gpa(message: Message, state: FSMContext, linked_user_id: str | None, linked_email: str | None, user_lang: str):
    data = await state.get_data()
    lang = data.get("lang", user_lang)

    raw = (message.text or "").replace(",", ".").strip()
    try:
        gpa_val = float(raw)
        if not (0.0 <= gpa_val <= 5.0):
            raise ValueError("out of range")
    except ValueError:
        await message.answer(t("apply_gpa_invalid", lang))
        return

    await state.update_data(gpa=str(gpa_val))
    await state.clear()

    if not linked_user_id:
        await message.answer(t("apply_auth_error", lang))
        return

    await message.answer(t("apply_creating", lang))
    app_id = await create_draft_application(linked_user_id, linked_email or "")

    if app_id:
        await message.answer(
            t("apply_success", lang, base_url=BASE_URL, app_id=app_id),
            disable_web_page_preview=True
        )
    else:
        await message.answer(t("apply_error", lang))