from aiogram.types import InlineKeyboardMarkup, InlineKeyboardButton
from app.config import settings
from app.i18n import t

BASE_URL = settings.BASE_URL


def get_interests_kb(lang: str = "ru") -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text=t("kb_tech", lang),    callback_data="ans_tech")],
        [InlineKeyboardButton(text=t("kb_people", lang),  callback_data="ans_people")],
        [InlineKeyboardButton(text=t("kb_art", lang),     callback_data="ans_art")],
        [InlineKeyboardButton(text=t("kb_science", lang), callback_data="ans_science")],
    ])


def get_strengths_kb(lang: str = "ru") -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text=t("kb_logic", lang),      callback_data="ans_logic")],
        [InlineKeyboardButton(text=t("kb_ideas", lang),      callback_data="ans_ideas")],
        [InlineKeyboardButton(text=t("kb_leadership", lang), callback_data="ans_leadership")],
        [InlineKeyboardButton(text=t("kb_details", lang),    callback_data="ans_details")],
    ])


def get_subjects_kb(lang: str = "ru") -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text=t("kb_math", lang),       callback_data="ans_math")],
        [InlineKeyboardButton(text=t("kb_languages", lang),  callback_data="ans_languages")],
        [InlineKeyboardButton(text=t("kb_nature", lang),     callback_data="ans_nature")],
        [InlineKeyboardButton(text=t("kb_humanities", lang), callback_data="ans_humanities")],
    ])


def get_personality_kb(lang: str = "ru") -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text=t("kb_introvert", lang), callback_data="ans_introvert")],
        [InlineKeyboardButton(text=t("kb_extrovert", lang), callback_data="ans_extrovert")],
        [InlineKeyboardButton(text=t("kb_ambivert", lang),  callback_data="ans_ambivert")],
    ])


def get_final_web_kb(lang: str = "ru") -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(
            text=t("career_site_btn", lang),
            url=f"{BASE_URL}/career"
        )]
    ])