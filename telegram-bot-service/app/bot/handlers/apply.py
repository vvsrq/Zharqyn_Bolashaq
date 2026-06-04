from aiogram import Router, html
from aiogram.types import Message
from aiogram.filters import Command
from aiogram.fsm.context import FSMContext

from app.bot.states.apply import ApplyWizard
from app.services.backend_client import get_user_applications, create_draft_application
from app.config import settings

BASE_URL=settings.BASE_URL

router = Router(name="apply_router")

@router.message(Command("apply"))
async def cmd_apply(message: Message, state: FSMContext, linked_user_id: str | None):
    # 1. Проверяем привязку аккаунта
    if not linked_user_id:
        await message.answer(
            "🔒 <b>Для подачи заявки необходимо войти в систему.</b>\n\n"
            "Пожалуйста, привяжите Telegram в личном кабинете на сайте Zharqyn Bolashaq или "
            "пройдите тест /career, если вы еще не зарегистрированы."
        )
        return

    await message.answer("🔄 Проверяю ваши текущие заявки...")
    apps = await get_user_applications(linked_user_id)
    
    # 2. Проверяем, нет ли уже черновика
    if apps:
        drafts = [app for app in apps if app.get('status') == 'DRAFT']
        if drafts:
            draft_id = drafts[0].get('id')
            await message.answer(
                "📝 <b>У вас уже есть незаконченная заявка (черновик)!</b>\n\n"
                f"Вам не нужно начинать заново. Пожалуйста, перейдите на сайт, "
                f"чтобы загрузить необходимые документы и отправить её:\n\n"
                f"👉 <a href='{BASE_URL}/applications/{draft_id}/edit'>Продолжить заполнение заявки</a>",
                disable_web_page_preview=True
            )
            return

    # 3. Начинаем сбор данных
    await state.set_state(ApplyWizard.full_name)
    await message.answer(
        "🚀 <b>Давайте создадим черновик вашей заявки!</b>\n"
        "Я задам 3 простых вопроса. Остальные данные и документы вы сможете "
        "дозагрузить позже с компьютера.\n\n"
        "<i>Шаг 1 из 3:</i> Введите ваше полное ФИО (как в документах):"
    )

@router.message(ApplyWizard.full_name)
async def process_full_name(message: Message, state: FSMContext):
    await state.update_data(full_name=message.text)
    await state.set_state(ApplyWizard.region)
    await message.answer(
        "📍 <i>Шаг 2 из 3:</i> Укажите ваш регион или город проживания (например: Алматы, Павлодарская область):"
    )

@router.message(ApplyWizard.region)
async def process_region(message: Message, state: FSMContext):
    await state.update_data(region=message.text)
    await state.set_state(ApplyWizard.gpa)
    await message.answer(
        "📊 <i>Шаг 3 из 3:</i> Какой у вас средний балл (GPA) или средняя оценка в аттестате?\n"
        "(Например: 4.8 или 3.5)"
    )

@router.message(ApplyWizard.gpa)
async def process_gpa(message: Message, state: FSMContext, linked_user_id: str | None):
    # Сохраняем последний ответ
    await state.update_data(gpa=message.text)
    
    user_data = await state.get_data()
    await state.clear() # Сразу очищаем состояние

    # Пользователь мог отвязать аккаунт во время заполнения, проверяем еще раз
    if not linked_user_id:
        await message.answer("❌ Ошибка авторизации. Пожалуйста, привяжите аккаунт заново.")
        return

    await message.answer("⏳ Создаю черновик вашей заявки...")

    # Отправляем на бэкенд
    payload = {
        "fullName": user_data.get("full_name"),
        "region": user_data.get("region"),
        "gpa": user_data.get("gpa")
    }
    
    app_id = await create_draft_application(linked_user_id, payload)

    if app_id:
        await message.answer(
            "✅ <b>Черновик заявки успешно создан!</b>\n\n"
            "Вы отлично начали. Теперь вам осталось самое главное — загрузить мотивационное "
            "письмо и сканы документов.\n\n"
            f"💻 Откройте сайт с компьютера и завершите подачу:\n"
            f"👉 <a href='{BASE_URL}/applications/{app_id}/edit'>Перейти к заявке #{app_id}</a>",
            disable_web_page_preview=True
        )
    else:
        await message.answer(
            "❌ К сожалению, произошла ошибка при создании черновика. "
            "Пожалуйста, попробуйте создать заявку напрямую через сайт."
        )