from aiogram.types import InlineKeyboardMarkup, InlineKeyboardButton
from app.config import settings

BASE_URL=settings.BASE_URL

def get_interests_kb() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text="💻 Технологии и IT", callback_data="ans_tech")],[InlineKeyboardButton(text="👥 Общение и помощь людям", callback_data="ans_people")],[InlineKeyboardButton(text="🎨 Творчество и дизайн", callback_data="ans_art")],[InlineKeyboardButton(text="🔬 Наука и исследования", callback_data="ans_science")]
    ])

def get_strengths_kb() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text="🧩 Логика и анализ", callback_data="ans_logic")],[InlineKeyboardButton(text="💡 Генерация идей", callback_data="ans_ideas")],
        [InlineKeyboardButton(text="📢 Лидерство и управление", callback_data="ans_leadership")],[InlineKeyboardButton(text="✅ Внимательность к деталям", callback_data="ans_details")]
    ])

def get_subjects_kb() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text="🧮 Математика / Физика", callback_data="ans_math")],
        [InlineKeyboardButton(text="📚 Литература / Языки", callback_data="ans_languages")],[InlineKeyboardButton(text="🌍 Биология / Химия / География", callback_data="ans_nature")],[InlineKeyboardButton(text="📜 История / Обществознание", callback_data="ans_humanities")]
    ])

def get_personality_kb() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text="Тихо и вдумчиво (Интроверт)", callback_data="ans_introvert")],[InlineKeyboardButton(text="Активно и в команде (Экстраверт)", callback_data="ans_extrovert")],[InlineKeyboardButton(text="По ситуации (Амбиверт)", callback_data="ans_ambivert")]
    ])

def get_final_web_kb() -> InlineKeyboardMarkup:
    # Кнопка для перехода на сайт после получения результата
    return InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(
            text="🌐 Перейти на сайт для подачи заявки", 
            url=f"{BASE_URL}/career/results?source=tg"
        )]
    ])