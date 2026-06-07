from aiogram import Router, F
from aiogram.types import Message, CallbackQuery
from aiogram.filters import Command
from aiogram.types import InlineKeyboardMarkup, InlineKeyboardButton

from app.storage.link_store import save_lang
from app.i18n import t
from app.config import settings

router = Router(name="lang_router")

BASE_URL = settings.BASE_URL

_LANG_FLAGS = {
    "ru": "🇷🇺 Русский",
    "kz": "🇰🇿 Қазақша",
    "en": "🇬🇧 English",
}


def get_lang_kb() -> InlineKeyboardMarkup:
    """Клавиатура для команды /lang — меняет язык."""
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text=label, callback_data=f"lang_{code}")]
        for code, label in _LANG_FLAGS.items()
    ])


def get_start_lang_kb() -> InlineKeyboardMarkup:
    """Клавиатура для первого /start — после нажатия показывает приветствие."""
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text=label, callback_data=f"start_lang_{code}")]
        for code, label in _LANG_FLAGS.items()
    ])


# ── /lang команда ──────────────────────────────────────────────────────────────

@router.message(Command("lang"))
async def cmd_lang(message: Message, user_lang: str):
    await message.answer(t("choose_lang", user_lang), reply_markup=get_lang_kb())


@router.callback_query(F.data.in_({"lang_ru", "lang_kz", "lang_en"}))
async def process_lang(callback: CallbackQuery):
    new_lang = callback.data.split("_")[1]
    await save_lang(callback.from_user.id, new_lang)
    await callback.message.edit_text(t("lang_set", new_lang))
    await callback.answer()


# ── Выбор языка при первом /start ──────────────────────────────────────────────

@router.callback_query(F.data.in_({"start_lang_ru", "start_lang_kz", "start_lang_en"}))
async def process_start_lang(callback: CallbackQuery):
    # callback.data = "start_lang_ru" → new_lang = "ru"
    new_lang = callback.data.split("_")[2]
    await save_lang(callback.from_user.id, new_lang)

    # Редактируем приветственное сообщение → показываем welcome на выбранном языке
    await callback.message.edit_text(t("welcome", new_lang))
    await callback.answer()
