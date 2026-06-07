from aiogram import Router, F
from aiogram.types import Message, CallbackQuery
from aiogram.filters import Command
from aiogram.fsm.context import FSMContext
import logging

from app.bot.states.career import CareerTest
from app.bot.keyboards import career as kb
from app.services.ai_client import submit_career_test
from app.i18n import t

logger = logging.getLogger(__name__)
router = Router(name="career_router")


@router.message(Command("career"))
async def start_career_test(message: Message, state: FSMContext, user_lang: str):
    await state.set_state(CareerTest.interests)
    await state.update_data(lang=user_lang)
    await message.answer(t("career_intro", user_lang), reply_markup=kb.get_interests_kb(user_lang))


@router.callback_query(CareerTest.interests)
async def process_interests(callback: CallbackQuery, state: FSMContext):
    data = await state.get_data()
    lang = data.get("lang", "ru")
    await state.update_data(interests=callback.data.replace("ans_", ""))
    await state.set_state(CareerTest.strengths)
    await callback.message.edit_text(t("career_q2", lang), reply_markup=kb.get_strengths_kb(lang))
    await callback.answer()


@router.callback_query(CareerTest.strengths)
async def process_strengths(callback: CallbackQuery, state: FSMContext):
    data = await state.get_data()
    lang = data.get("lang", "ru")
    await state.update_data(strengths=callback.data.replace("ans_", ""))
    await state.set_state(CareerTest.subjects)
    await callback.message.edit_text(t("career_q3", lang), reply_markup=kb.get_subjects_kb(lang))
    await callback.answer()


@router.callback_query(CareerTest.subjects)
async def process_subjects(callback: CallbackQuery, state: FSMContext):
    data = await state.get_data()
    lang = data.get("lang", "ru")
    await state.update_data(subjects=callback.data.replace("ans_", ""))
    await state.set_state(CareerTest.personality)
    await callback.message.edit_text(t("career_q4", lang), reply_markup=kb.get_personality_kb(lang))
    await callback.answer()


@router.callback_query(CareerTest.personality)
async def process_personality(callback: CallbackQuery, state: FSMContext):
    data = await state.get_data()
    lang = data.get("lang", "ru")

    await callback.message.edit_text(t("career_analyzing", lang))
    await callback.answer()

    await state.update_data(personality=callback.data.replace("ans_", ""))
    user_data = await state.get_data()
    await state.clear()

    logger.info(f"Submitting career test: {user_data} in {lang}")
    result = await submit_career_test(user_data, lang)

    if not result:
        await callback.message.answer(t("career_service_error", lang))
        return

    directions = result.get("directions", [])
    summary = result.get("summary_for_user", "")

    if not directions:
        await callback.message.answer(t("career_no_directions", lang))
        return

    response_text = t("career_result_header", lang)
    for i, direction in enumerate(directions, 1):
        label = direction.get("label", "")
        reasoning = direction.get("reasoning", "")
        match_percent = direction.get("match_percent", 0)
        response_text += f"{i}. <b>{label}</b> ({match_percent}%)\n<i>{reasoning}</i>\n\n"

    if summary:
        response_text += f"<i>💡 {summary}</i>\n\n"

    response_text += t("career_result_footer", lang)
    await callback.message.answer(response_text, reply_markup=kb.get_final_web_kb(lang))