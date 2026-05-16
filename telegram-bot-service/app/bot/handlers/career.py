from aiogram import Router, F
from aiogram.types import Message, CallbackQuery
from aiogram.filters import Command
from aiogram.fsm.context import FSMContext
import logging

from app.bot.states.career import CareerTest
from app.bot.keyboards import career as kb
from app.services.ai_client import submit_career_test

logger = logging.getLogger(__name__)
router = Router(name="career_router")

# --- ШАГ 1: Запуск ---
@router.message(Command("career"))
async def start_career_test(message: Message, state: FSMContext):
    await state.set_state(CareerTest.interests)
    await message.answer(
        "🧠 <b>Экспресс-профориентация с ИИ</b>\n\n"
        "Ответьте на 4 коротких вопроса, и наш ИИ подберет вам топ-3 направления для учебы.\n\n"
        "<b>Вопрос 1: Что вам больше всего нравится делать в свободное время?</b>",
        reply_markup=kb.get_interests_kb()
    )

# --- ШАГ 2: Сохраняем интересы, спрашиваем сильные стороны ---
@router.callback_query(CareerTest.interests)
async def process_interests(callback: CallbackQuery, state: FSMContext):
    # Сохраняем ответ (можно парсить callback_data для более сложных текстов)
    await state.update_data(interests=callback.data.replace('ans_', ''))
    await state.set_state(CareerTest.strengths)
    
    await callback.message.edit_text(
        "<b>Вопрос 2: В чем ваши главные сильные стороны?</b>",
        reply_markup=kb.get_strengths_kb()
    )
    await callback.answer()

# --- ШАГ 3: Сохраняем сильные стороны, спрашиваем предметы ---
@router.callback_query(CareerTest.strengths)
async def process_strengths(callback: CallbackQuery, state: FSMContext):
    await state.update_data(strengths=callback.data.replace('ans_', ''))
    await state.set_state(CareerTest.subjects)
    
    await callback.message.edit_text(
        "<b>Вопрос 3: Какие предметы даются вам легче всего?</b>",
        reply_markup=kb.get_subjects_kb()
    )
    await callback.answer()

# --- ШАГ 4: Сохраняем предметы, спрашиваем тип личности ---
@router.callback_query(CareerTest.subjects)
async def process_subjects(callback: CallbackQuery, state: FSMContext):
    await state.update_data(subjects=callback.data.replace('ans_', ''))
    await state.set_state(CareerTest.personality)
    
    await callback.message.edit_text(
        "<b>Вопрос 4: Как вам комфортнее работать?</b>",
        reply_markup=kb.get_personality_kb()
    )
    await callback.answer()

# --- ФИНАЛ: Отправка в AI и вывод результата ---
@router.callback_query(CareerTest.personality)
async def process_personality(callback: CallbackQuery, state: FSMContext):
    await callback.message.edit_text("⏳ <i>Анализирую ваши ответы с помощью ИИ... Это займет несколько секунд.</i>")
    await callback.answer()

    # Сохраняем последний ответ
    await state.update_data(personality=callback.data.replace('ans_', ''))
    
    # Достаем все ответы
    user_data = await state.get_data()
    
    # Очищаем состояние
    await state.clear()

    # Идем в AI-сервис
    logger.info(f"Submitting career test with answers: {user_data}")
    result = await submit_career_test(user_data)

    if not result:
        logger.error(f"AI service returned None/empty result")
        await callback.message.answer(
            "❌ К сожалению, сервис профориентации временно недоступен. Попробуйте позже."
        )
        return

    directions = result.get("directions", [])
    summary = result.get("summary_for_user", "")
    
    logger.info(f"AI Result: {len(directions)} directions, summary length: {len(summary)}")
    
    if not directions:
        logger.error(f"No directions in AI response. Full result: {result}")
        await callback.message.answer(
            "❌ ИИ не смог определить подходящие направления. Попробуйте еще раз."
        )
        return

    # Рендерим результат
    response_text = "🎯 <b>На основе ваших ответов, ИИ рекомендует следующие направления:</b>\n\n"
    
    for i, direction in enumerate(directions, 1):
        # AI возвращает объекты с label, reasoning и match_percent
        label = direction.get("label", "Направление")
        reasoning = direction.get("reasoning", "")
        match_percent = direction.get("match_percent", 0)
        logger.debug(f"Direction {i}: {label} ({match_percent}%), reasoning length: {len(reasoning)}")
        response_text += f"{i}. <b>{label}</b> ({match_percent}%)\n<i>{reasoning}</i>\n\n"

    if summary:
        response_text += f"<i>💡 {summary}</i>\n\n"

    response_text += "Узнайте больше подробностей и подайте заявку на стипендию прямо сейчас!"

    await callback.message.answer(
        response_text,
        reply_markup=kb.get_final_web_kb() # Кнопка перехода на сайт
    )