#!/usr/bin/env python3
"""
seed.py — наполняет dev/demo БД Zharqyn Bolashaq реалистичными данными
для дипломной защиты.

Запуск из корня AI-Application-Analysis-Service-main:
    uv run python scripts/seed.py            # доливает к существующему
    uv run python scripts/seed.py --clean    # сначала сносит ранее засиженное

Идентификация засиженных данных:
    users.email LIKE 'seed-%@bolashaq.test'

Существующие реальные пользователи и заявки НЕ затрагиваются.
"""
from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import logging
import os
import random
import sys
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT))

# Загружаем .env из корня сервиса
env_path = REPO_ROOT / ".env"
if env_path.exists():
    for line in env_path.read_text().splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, _, val = line.partition("=")
            os.environ.setdefault(key.strip(), val.strip().strip('"'))

# DATABASE_URL из docker-compose недоступен снаружи — переопределяем на хост-порт.
os.environ["DATABASE_URL"] = os.environ.get(
    "SEED_DATABASE_URL",
    "postgresql+asyncpg://jarqyn:jarqyn@localhost:5433/jarqyn",
)

import asyncpg
import bcrypt

from app.core.database import AsyncSessionLocal
from app.services.plagiarism_service import check_motivation, format_warning

logging.basicConfig(level=logging.WARNING, format="%(message)s")
log = logging.getLogger("seed")
log.setLevel(logging.INFO)

random.seed(20260507)  # детерминированный сидинг

# ──────────────────────────────────────────────────────────────────────────
# ФИКСТУРЫ
# ──────────────────────────────────────────────────────────────────────────

SEED_EMAIL_DOMAIN = "bolashaq.test"
SEED_PASSWORD = "Test1234!"

REGIONS = [
    "Алматы", "Астана", "Шымкент", "Карагандинская область",
    "Атырауская область", "Актюбинская область", "Костанайская область",
    "Павлодарская область", "Западно-Казахстанская область",
]

KZ_FIRST_NAMES_M = [
    "Алмат", "Айдар", "Бауыржан", "Данияр", "Ерлан", "Жанибек",
    "Ислам", "Канат", "Мирас", "Нурлан", "Олжас", "Райымбек",
    "Серик", "Тимур", "Ұлан",
]
KZ_FIRST_NAMES_F = [
    "Айгерим", "Алия", "Аруна", "Балжан", "Гульнар", "Динара",
    "Жанна", "Зарина", "Камилла", "Лаура", "Мадина", "Нурай",
    "Сабина", "Томирис", "Шынар",
]
KZ_LAST_NAMES = [
    "Абдиев", "Абдрахманов", "Алимбетов", "Ахметов", "Бекенов",
    "Болатов", "Дастанов", "Ермеков", "Жанибеков", "Касенов",
    "Маратов", "Нуриев", "Рахимов", "Сейтжанов", "Тулеуов",
    "Каримов", "Сагитов", "Бектұрсын", "Айдаров", "Жумабай",
]

SCHOOLS = [
    "НИШ ХБН г. Алматы", "НИШ ФМН г. Астана",
    "Гимназия №25 г. Шымкент", "Лицей №8 г. Караганда",
    "Школа-лицей №48 г. Атырау", "СШ №16 г. Актобе",
    "Гимназия им. Абая, Костанай", "СОШ №42 г. Павлодар",
    "Лицей-интернат «Білім-Инновация» Уральск",
    "BINOM School Алматы", "QSI International Astana",
]

ENT_PROFILES = ["PHYS_MATH", "CHEM_BIO", "INFO_PHYS", "GEOGR_FOREIGN", "WHIST_FOREIGN"]
SOCIAL_STATUSES = ["NONE", "ORPHAN", "LARGE_FAMILY", "DISABILITY", "LOW_INCOME", "RURAL"]
SOCIAL_WEIGHTS = [60, 4, 14, 4, 12, 6]  # в процентах — большинство NONE

# Каталог: 10 универов
UNIVERSITIES: list[dict[str, str]] = [
    {"name": "KIMEP University", "city": "Алматы", "region": "Алматы"},
    {"name": "Назарбаев Университет", "city": "Астана", "region": "Астана"},
    {"name": "КазНУ им. аль-Фараби", "city": "Алматы", "region": "Алматы"},
    {"name": "КазНТУ им. Сатпаева", "city": "Алматы", "region": "Алматы"},
    {"name": "Astana IT University", "city": "Астана", "region": "Астана"},
    {"name": "МУИТ (IITU)", "city": "Алматы", "region": "Алматы"},
    {"name": "КазНМУ им. Асфендиярова", "city": "Алматы", "region": "Алматы"},
    {"name": "КазНПУ им. Абая", "city": "Алматы", "region": "Алматы"},
    {"name": "ЕНУ им. Гумилева", "city": "Астана", "region": "Астана"},
    {"name": "КарГТУ", "city": "Караганда", "region": "Карагандинская область"},
]

# Программы: (univ_index, code, name, degree, duration, languages, grant_count, passing_score, profile)
PROGRAMS: list[tuple] = [
    # KIMEP (0)
    (0, "6B04101", "Business Administration", "BACHELOR", "4 года", "EN/RU", 25, 110, "PHYS_MATH"),
    (0, "6B04102", "Finance", "BACHELOR", "4 года", "EN/RU", 20, 115, "PHYS_MATH"),
    (0, "6B03102", "International Relations", "BACHELOR", "4 года", "EN/RU", 15, 105, "WHIST_FOREIGN"),
    (0, "6B02101", "Graphic Design", "BACHELOR", "4 года", "EN/RU", 10, 90, "GEOGR_FOREIGN"),
    # NU (1)
    (1, "6B06101", "Computer Science", "BACHELOR", "4 года", "EN", 40, 130, "INFO_PHYS"),
    (1, "6B07101", "Mechanical Engineering", "BACHELOR", "4 года", "EN", 25, 120, "PHYS_MATH"),
    (1, "6B04101", "Economics", "BACHELOR", "4 года", "EN", 20, 115, "PHYS_MATH"),
    # Al-Farabi (2)
    (2, "6B05101", "Biology", "BACHELOR", "4 года", "RU/KZ", 30, 95, "CHEM_BIO"),
    (2, "6B03101", "International Relations", "BACHELOR", "4 года", "RU/KZ", 25, 100, "WHIST_FOREIGN"),
    (2, "6B02301", "Translation Studies (English)", "BACHELOR", "4 года", "RU/KZ/EN", 20, 95, "WHIST_FOREIGN"),
    (2, "6B05201", "Chemistry", "BACHELOR", "4 года", "RU/KZ", 15, 90, "CHEM_BIO"),
    # Satbayev (3)
    (3, "6B07301", "Civil Engineering", "BACHELOR", "4 года", "RU/KZ", 35, 100, "PHYS_MATH"),
    (3, "6B07401", "Petroleum Engineering", "BACHELOR", "4 года", "RU/KZ", 25, 110, "PHYS_MATH"),
    (3, "6B07501", "Mining Engineering", "BACHELOR", "4 года", "RU/KZ", 20, 95, "PHYS_MATH"),
    # AITU (4)
    (4, "6B06101", "Software Engineering", "BACHELOR", "4 года", "EN/RU", 50, 115, "INFO_PHYS"),
    (4, "6B06102", "Information Systems", "BACHELOR", "4 года", "EN/RU", 30, 105, "INFO_PHYS"),
    (4, "6B06103", "Cybersecurity", "BACHELOR", "4 года", "EN/RU", 20, 110, "INFO_PHYS"),
    # IITU (5)
    (5, "6B06101", "Computer Science", "BACHELOR", "4 года", "EN/RU", 30, 100, "INFO_PHYS"),
    (5, "6B06104", "Data Science", "BACHELOR", "4 года", "EN/RU", 25, 110, "INFO_PHYS"),
    # KazNMU (6)
    (6, "6B10101", "General Medicine", "BACHELOR", "5 лет", "RU/KZ", 40, 120, "CHEM_BIO"),
    (6, "6B10102", "Dentistry", "BACHELOR", "5 лет", "RU/KZ", 20, 115, "CHEM_BIO"),
    (6, "6B10103", "Pharmacy", "BACHELOR", "4 года", "RU/KZ", 25, 100, "CHEM_BIO"),
    # KazNPU (7)
    (7, "6B01401", "Pedagogy & Methodology", "BACHELOR", "4 года", "RU/KZ", 40, 80, "WHIST_FOREIGN"),
    (7, "6B01501", "Mathematics Education", "BACHELOR", "4 года", "RU/KZ", 25, 90, "PHYS_MATH"),
    (7, "6B01601", "Physics Education", "BACHELOR", "4 года", "RU/KZ", 20, 85, "PHYS_MATH"),
    # ENU (8)
    (8, "6B02201", "Linguistics", "BACHELOR", "4 года", "RU/KZ/EN", 25, 95, "WHIST_FOREIGN"),
    (8, "6B04201", "Public Administration", "BACHELOR", "4 года", "RU/KZ", 20, 100, "GEOGR_FOREIGN"),
    (8, "6B05202", "Geology", "BACHELOR", "4 года", "RU/KZ", 15, 90, "PHYS_MATH"),
    # KGTU (9)
    (9, "6B07101", "Mechanical Engineering", "BACHELOR", "4 года", "RU/KZ", 30, 85, "PHYS_MATH"),
    (9, "6B07102", "Electrical Engineering", "BACHELOR", "4 года", "RU/KZ", 25, 90, "PHYS_MATH"),
]

ACHIEVEMENT_TEMPLATES = [
    ("OLYMPIAD", "Республиканская олимпиада по математике", "Министерство образования РК", "MATH", "NATIONAL", "SECOND_PLACE"),
    ("OLYMPIAD", "Олимпиада по физике «Звёздный путь»", "ФизМат школа НИШ", "PHYSICS", "REGIONAL", "FIRST_PLACE"),
    ("OLYMPIAD", "Олимпиада по информатике «Bebras»", "Astana IT University", "INFORMATICS", "NATIONAL", "THIRD_PLACE"),
    ("OLYMPIAD", "Олимпиада по химии им. Аухадиева", "КазНУ", "CHEMISTRY", "NATIONAL", "PARTICIPANT"),
    ("COMPETITION", "Хакатон Astana Hub Demo Day", "Astana Hub", "INFORMATICS", "NATIONAL", "THIRD_PLACE"),
    ("COMPETITION", "Robotics Cup of Kazakhstan", "Министерство образования РК", "ROBOTICS", "NATIONAL", "SECOND_PLACE"),
    ("COMPETITION", "Yandex Algorithms Cup", "Yandex.Algorithms", "INFORMATICS", "INTERNATIONAL", "PARTICIPANT"),
    ("PROJECT", "Платформа онлайн-расписания для школы", "Школьный совет", "INFORMATICS", "SCHOOL", "FINALIST"),
    ("PROJECT", "Telegram-бот для волонтёров поликлиники", "Поликлиника №3", "INFORMATICS", "REGIONAL", "FINALIST"),
    ("VOLUNTEERING", "Координатор волонтёров проекта «Жасыл Қазақстан»", "Министерство экологии РК", None, "NATIONAL", None),
    ("LEADERSHIP", "Председатель школьного парламента", "Гимназия №25", None, "SCHOOL", None),
    ("CREATIVE", "Финалист конкурса «JasNur»", "ОФ JasNur", "ART", "NATIONAL", "FINALIST"),
    ("SCIENCE", "Региональная научно-практическая конференция", "Управление образования", "BIOLOGY", "REGIONAL", "SECOND_PLACE"),
    ("SPORTS", "Призёр Республиканской спартакиады по шахматам", "Федерация шахмат РК", None, "NATIONAL", "THIRD_PLACE"),
]

# Распределение статусов на 40 кандидатов (индексы 0..39)
STATUS_PLAN = (
    ["DRAFT"] * 5
    + ["SUBMITTED"] * 8
    + ["UNDER_REVIEW"] * 12
    + ["APPROVED"] * 8
    + ["REJECTED"] * 5
    + ["WAITING_DOCUMENTS"] * 2
)
assert len(STATUS_PLAN) == 40

# Plagiarism пары (индексы заявок). Кладём в SUBMITTED-блок (индексы 5..12).
PLAGIARISM_PAIRS = [(5, 9), (6, 12)]
# Тексты пар
PLAGIARISM_TEXTS = {
    (5, 9): {
        "topic": "IT",
        "a": (
            "С детских лет меня привлекают технологии и программирование. "
            "В 14 лет я начал самостоятельно изучать Python, прошёл онлайн-курс "
            "CS50 от Гарварда и написал несколько pet-проектов на JavaScript: "
            "Telegram-бота для расписания школы и небольшой клон Тетриса. "
            "Я хочу поступить на специальность Computer Science, развиваться "
            "до уровня senior software engineer и через пять лет работать в "
            "команде, которая строит образовательные продукты для Казахстана. "
            "Грант Zharqyn Bolashaq поможет мне получить качественное "
            "образование без финансового давления на семью."
        ),
        "b": (
            "Меня с детства привлекают технологии. В 14 лет я начал учить "
            "Python самостоятельно, потом прошёл курс CS50 от Harvard и сделал "
            "несколько собственных проектов на JavaScript: бота в Telegram для "
            "школьного расписания и небольшую игру в стиле Тетриса. Хочу "
            "поступить на Computer Science, вырасти до senior software engineer "
            "и через пять лет работать над образовательными продуктами в "
            "Казахстане. Грант Zharqyn Bolashaq поможет получить хорошее "
            "образование без нагрузки на семейный бюджет."
        ),
    },
    (6, 12): {
        "topic": "MEDICINE",
        "a": (
            "Моя мечта — стать врачом-кардиохирургом. С 12 лет я хожу на "
            "тематические школы по биологии и химии, прошёл курс по анатомии "
            "в КазНМУ. Я волонтёрю в местной поликлинике уже два года, помогаю "
            "регистратуре и вижу, как сильно регионам не хватает квалифицированных "
            "хирургов. Хочу учиться на лечебном факультете, специализироваться на "
            "кардиохирургии и через десять лет вернуться работать в Шымкент. "
            "Грант Zharqyn Bolashaq для меня — возможность получить медицинское "
            "образование, которое моя семья самостоятельно оплатить не может."
        ),
        "b": (
            "С 12 лет я мечтаю стать кардиохирургом. Я регулярно посещаю "
            "тематические летние школы по химии и биологии, окончил курс по "
            "анатомии при КазНМУ. Уже два года волонтёрю в районной поликлинике, "
            "работаю в регистратуре и вижу, насколько в регионах не хватает "
            "хирургов высокой квалификации. Планирую поступить на лечебное "
            "дело, специализироваться по кардиохирургии и через десять лет "
            "вернуться в Шымкент работать. Грант Zharqyn Bolashaq — реальная "
            "возможность получить медицинское образование, оплатить которое "
            "сама семья не сможет."
        ),
    },
}


# ──────────────────────────────────────────────────────────────────────────
# HELPERS
# ──────────────────────────────────────────────────────────────────────────

def bcrypt_hash(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt(rounds=10)).decode()


def weighted_choice(items: list[str], weights: list[int]) -> str:
    return random.choices(items, weights=weights, k=1)[0]


def gen_iin(birth_date: datetime, gender_male: bool) -> str:
    """Синтетический ИИН — формат КЗ: YYMMDDCGNNNNK (12 цифр)."""
    yy = birth_date.year % 100
    mm = birth_date.month
    dd = birth_date.day
    cg = "3" if gender_male else "4"  # 3=м/2000s, 4=ж/2000s
    serial = f"{random.randint(1, 9999):04d}"     # 4 цифры
    check = str(random.randint(0, 9))             # контрольная цифра
    return f"{yy:02d}{mm:02d}{dd:02d}{cg}{serial}{check}"


def gen_phone() -> str:
    return f"+7707{random.randint(1000000, 9999999)}"


def random_motivation(direction: str, name: str) -> str:
    """Базовая мотивашка для не-плагиатных заявок — варьируется по направлению."""
    intros = [
        f"Меня зовут {name}, и я хочу подать заявку на грант Zharqyn Bolashaq.",
        f"Я {name}, выпускник школы, и мечтаю получить высшее образование по гранту.",
    ]
    bodies = {
        "IT": [
            "С седьмого класса я увлёкся программированием — собирал свой первый сайт "
            "на HTML, потом перешёл на Python и сделал несколько ботов. "
            "Хочу развивать казахстанскую IT-индустрию.",
            "Программирование — это моя страсть. Прошёл курсы Coursera по Python и Java, "
            "написал десктопное приложение для родителей-предпринимателей. "
            "Цель — стать ведущим разработчиком в KZ tech-сцене.",
        ],
        "MEDICINE": [
            "С детства я хочу стать врачом, потому что в нашем регионе остро не хватает "
            "квалифицированных специалистов. Помогал в поликлинике, прошёл базовые курсы "
            "первой помощи. Цель — вернуться работать в родной город.",
            "Врачебная профессия — это моё призвание. Регулярно читаю учебники по биологии, "
            "посещал летние школы по медицине. Хочу учиться, чтобы лечить людей.",
        ],
        "ENG": [
            "Инженерия — это про создание реальных вещей, которыми пользуются миллионы. "
            "Я разбирал старые электроприборы, собирал arduino-проекты, прошёл курс "
            "по сопромату онлайн. Готов учиться, работать и строить.",
            "Меня с детства интересует, как всё устроено. Я хочу проектировать здания "
            "и инфраструктуру, чтобы Казахстан становился современнее.",
        ],
        "BUSINESS": [
            "В семье у нас небольшой бизнес, я с 15 лет помогал маме с бухгалтерией и "
            "продажами. Хочу системно изучить финансы и стратегию, чтобы развивать "
            "семейное дело и помогать другим предпринимателям.",
            "Меня привлекает мир бизнеса и принятия решений. Прошёл курс «Основы "
            "финансов» от Coursera, читаю Harvard Business Review. Цель — развивать "
            "стартап-экосистему в Казахстане.",
        ],
        "EDU": [
            "Я хочу стать учителем, потому что вижу, как сильно один хороший преподаватель "
            "может изменить жизнь ребёнка. Уже два года репетирую младших школьников по "
            "математике. Хочу выйти на профессиональный уровень.",
            "Образование — это базис всего. Я хочу преподавать в школе, особенно в "
            "регионах, где не хватает учителей.",
        ],
        "HUM": [
            "Языки и культура — то, чем я живу. Свободно говорю на трёх языках, "
            "перевожу субтитры к документальным фильмам. Хочу развиваться как "
            "переводчик и культуролог.",
            "Я увлекаюсь историей и международными отношениями, читаю много книг "
            "о геополитике Центральной Азии. Цель — работать в дипломатии.",
        ],
    }
    closures = [
        "Грант Zharqyn Bolashaq — это шанс получить образование, которое моя семья "
        "не может оплатить самостоятельно. Я готов учиться и приносить пользу стране.",
        "Без гранта моя мечта останется мечтой. Я обещаю серьёзно относиться к учёбе "
        "и оправдать доверие, оказанное программой.",
    ]
    body_pool = bodies.get(direction, bodies["BUSINESS"])
    return f"{random.choice(intros)} {random.choice(body_pool)} {random.choice(closures)}"


def derive_ai_analysis(
    ent_score: int, gpa: float, achievements_count: int,
    motivation_text: str, social_status: str,
) -> dict[str, Any]:
    """
    Детерминированный AI-анализ из академических метрик.
    Без живого Gemini-вызова — для дипломной демо достаточно правдоподобных значений.
    """
    ent_pts = round(min(25.0, ent_score / 140 * 25))
    gpa_pts = round(min(15.0, gpa / 4.0 * 15))
    ach_pts = min(20, achievements_count * 5 + (5 if achievements_count else 0))
    motiv_len = len(motivation_text or "")
    motiv_pts = 10 + min(15, motiv_len // 100)
    soc_map = {
        "NONE": 0, "ORPHAN": 15, "LARGE_FAMILY": 12, "DISABILITY": 15,
        "LOW_INCOME": 10, "RURAL": 8,
    }
    soc_pts = soc_map.get(social_status, 0)
    total = ent_pts + gpa_pts + ach_pts + motiv_pts + soc_pts
    if total >= 80:
        tier = "STRONG"
    elif total >= 50:
        tier = "MEDIUM"
    else:
        tier = "WEAK"

    return {
        "summary": (
            f"Кандидат с ENT {ent_score}, GPA {gpa:.2f} и {achievements_count} "
            f"достижением(ями). Мотивационное письмо длиной {motiv_len} символов. "
            f"Социальный статус: {social_status}."
        ),
        "extracted_achievements": [],  # заполняется отдельно
        "stated_goals": "Получить высшее образование по выбранному направлению.",
        "missing_information_flags": (
            [] if motiv_len > 200 else ["Мотивационное письмо слишком короткое."]
        ),
        "consistency_warnings": [],  # plagiarism warnings добавляются позже
        "reviewer_support_notes": (
            f"Рекомендовать к одобрению." if tier == "STRONG"
            else f"Требует внимания рецензента."
        ),
        "score": total,
        "tier": tier,
        "per_criterion_scores": {
            "ENT_SCORE": ent_pts, "GPA": gpa_pts, "ACHIEVEMENTS": ach_pts,
            "MOTIVATION": motiv_pts, "SOCIAL_STATUS": soc_pts,
        },
        "per_criterion_reasoning": {
            "ENT_SCORE": f"ENT {ent_score} — {'высокий' if ent_score >= 110 else 'средний' if ent_score >= 80 else 'низкий'} результат.",
            "GPA": f"GPA {gpa:.2f} — {'отличный' if gpa >= 3.7 else 'хороший' if gpa >= 3.0 else 'удовлетворительный'}.",
            "ACHIEVEMENTS": f"Заявлено {achievements_count} достижений.",
            "MOTIVATION": (
                "Мотивационное письмо развёрнуто и связно." if motiv_len > 400
                else "Мотивационное письмо краткое, можно подробнее."
            ),
            "SOCIAL_STATUS": (
                f"Социальный статус '{social_status}' учтён."
                if social_status != "NONE" else "Стандартная категория."
            ),
        },
    }


# ──────────────────────────────────────────────────────────────────────────
# MAIN
# ──────────────────────────────────────────────────────────────────────────

async def get_pg_pool() -> asyncpg.Pool:
    """Прямое asyncpg-подключение (быстрее SQLAlchemy для bulk-сидинга)."""
    return await asyncpg.create_pool(
        host="localhost", port=5433, user="jarqyn", password="jarqyn",
        database="jarqyn", min_size=1, max_size=4,
    )


async def clean_seeded_data(pool: asyncpg.Pool) -> None:
    """
    Удаляет всё ранее засиженное.

    Внимание к FK:
    - applications.user_id НЕ имеет FK на users → удалять заявки явно,
      иначе после удаления юзеров остаются orphan-заявки.
    - review_assignments/review_assessments.reviewer_id имеют FK с RESTRICT
      → сносить до users.
    - personal_data/education/preferences/achievements — CASCADE от applications,
      удалятся автоматически при DELETE applications.
    """
    log.info("→ clean: snose seed data in dependency order")
    async with pool.acquire() as c:
        seed_users_sub = (
            "(SELECT id FROM users WHERE email LIKE 'seed-%@bolashaq.test')"
        )
        # Орфаны от прошлых неудачных прогонов опознаём по user_email — оригинальные
        # юзеры могли быть удалены, но заявки остались.
        seed_apps_sub = (
            "(SELECT id FROM applications "
            f" WHERE user_id IN {seed_users_sub} "
            "   OR user_email LIKE 'seed-%@bolashaq.test')"
        )

        # 1. ai_analysis (другая схема, без cascade из public)
        await c.execute(
            f"DELETE FROM ai_analysis.motivation_embeddings WHERE application_id IN {seed_apps_sub}"
        )
        await c.execute(
            f"DELETE FROM ai_analysis.analysis_results WHERE application_id IN {seed_apps_sub}"
        )
        # 2. review_* — RESTRICT FK на reviewer (seeded user)
        await c.execute(
            f"DELETE FROM review_assessments WHERE reviewer_id IN {seed_users_sub} "
            f"   OR decided_by IN {seed_users_sub} "
            f"   OR application_id IN {seed_apps_sub}"
        )
        await c.execute(
            f"DELETE FROM review_assignments WHERE reviewer_id IN {seed_users_sub} "
            f"   OR assigned_by IN {seed_users_sub} "
            f"   OR application_id IN {seed_apps_sub}"
        )
        # 3. applications (cascade сносит personal_data/education/preferences/achievements)
        deleted_apps = await c.execute(
            f"DELETE FROM applications "
            f"  WHERE user_id IN {seed_users_sub} "
            f"     OR user_email LIKE 'seed-%@bolashaq.test'"
        )
        log.info(f"   apps: {deleted_apps}")
        # 4. users
        deleted_users = await c.execute(
            "DELETE FROM users WHERE email LIKE 'seed-%@bolashaq.test'"
        )
        log.info(f"   users: {deleted_users}")
        # 5. catalog — целиком (preferences.program_id без FK)
        await c.execute("DELETE FROM programs")
        await c.execute("DELETE FROM universities")


async def seed_catalog(pool: asyncpg.Pool) -> dict[int, uuid.UUID]:
    """Вставляет универы и программы. Возвращает map idx_in_PROGRAMS → program_id."""
    log.info("→ catalog: 10 universities + 30 programs")
    univ_ids: list[uuid.UUID] = []
    program_ids: dict[int, uuid.UUID] = {}
    async with pool.acquire() as c:
        for u in UNIVERSITIES:
            uid = uuid.uuid4()
            await c.execute(
                "INSERT INTO universities (id, name, city, region) VALUES ($1, $2, $3, $4)",
                uid, u["name"], u["city"], u["region"],
            )
            univ_ids.append(uid)
        for idx, (univ_idx, code, name, degree, dur, langs, grants, pscore, profile) in enumerate(PROGRAMS):
            pid = uuid.uuid4()
            await c.execute(
                "INSERT INTO programs "
                "(id, university_id, program_code, program_name, degree, duration, languages, grant_count, passing_score, ent_profile) "
                "VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)",
                pid, univ_ids[univ_idx], code, name, degree, dur, langs, grants, pscore, profile,
            )
            program_ids[idx] = pid
    return program_ids


async def seed_users(pool: asyncpg.Pool) -> tuple[list[uuid.UUID], list[uuid.UUID]]:
    """Создаёт 3 reviewers + 40 candidates. Возвращает (reviewer_ids, candidate_ids)."""
    log.info("→ users: 3 reviewers + 40 candidates")
    pwd = bcrypt_hash(SEED_PASSWORD)
    reviewer_ids: list[uuid.UUID] = []
    candidate_ids: list[uuid.UUID] = []

    async with pool.acquire() as c:
        # roles map
        rows = await c.fetch("SELECT id, name FROM roles")
        role_id = {r["name"]: r["id"] for r in rows}
        role_user = role_id["ROLE_USER"]
        role_reviewer = role_id["ROLE_REVIEWER"]

        # 3 reviewers
        for i in range(3):
            uid = uuid.uuid4()
            email = f"seed-reviewer-{i+1}@{SEED_EMAIL_DOMAIN}"
            fn = ["Айгуль", "Бауыржан", "Гульнара"][i]
            ln = ["Сабитова", "Нурланов", "Ержанова"][i]
            await c.execute(
                "INSERT INTO users (id, email, password_hash, provider, first_name, last_name, is_active) "
                "VALUES ($1, $2, $3, 'LOCAL', $4, $5, true)",
                uid, email, pwd, fn, ln,
            )
            await c.execute(
                "INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2), ($1, $3)",
                uid, role_user, role_reviewer,
            )
            reviewer_ids.append(uid)

        # 40 candidates
        for i in range(40):
            uid = uuid.uuid4()
            email = f"seed-cand-{i+1:02d}@{SEED_EMAIL_DOMAIN}"
            is_male = (i % 2 == 0)
            fn_pool = KZ_FIRST_NAMES_M if is_male else KZ_FIRST_NAMES_F
            fn = fn_pool[i % len(fn_pool)]
            ln = KZ_LAST_NAMES[i % len(KZ_LAST_NAMES)]
            # ИИН для уникальности
            birth = datetime(2007, random.randint(1, 12), random.randint(1, 28))
            iin = gen_iin(birth, is_male)
            await c.execute(
                "INSERT INTO users (id, email, password_hash, provider, first_name, last_name, iin, is_active) "
                "VALUES ($1, $2, $3, 'LOCAL', $4, $5, $6, true)",
                uid, email, pwd, fn, ln, iin,
            )
            await c.execute(
                "INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2)",
                uid, role_user,
            )
            candidate_ids.append(uid)

    return reviewer_ids, candidate_ids


def pick_program(idx: int, programs: dict[int, uuid.UUID]) -> tuple[int, uuid.UUID]:
    """Циклически разбрасываем кандидатов по программам — равномерное распределение."""
    p_idx = idx % len(programs)
    return p_idx, programs[p_idx]


def program_to_direction(program_idx: int) -> str:
    """Карта индекс программы → 'IT' / 'MEDICINE' / etc для подбора мотивашки."""
    # См. PROGRAMS — индексы программ по группам:
    # IT/CS: 4, 14-19 → INFO_PHYS
    if program_idx in (4, 14, 15, 16, 17, 18):
        return "IT"
    # Engineering: 5, 11, 12, 13, 27, 28, 29 → PHYS_MATH
    if program_idx in (5, 11, 12, 13, 27, 28, 29):
        return "ENG"
    # Medicine: 19, 20, 21
    if program_idx in (19, 20, 21):
        return "MEDICINE"
    # Education: 22, 23, 24
    if program_idx in (22, 23, 24):
        return "EDU"
    # Humanities: 2, 8, 9, 25
    if program_idx in (2, 8, 9, 25):
        return "HUM"
    # Business / Economics
    return "BUSINESS"


async def seed_applications(
    pool: asyncpg.Pool,
    candidates: list[uuid.UUID],
    programs: dict[int, uuid.UUID],
) -> list[dict[str, Any]]:
    """
    Создаёт 40 заявок (по одной на кандидата) с personal_data, education, preferences,
    achievements (для ~50%). Возвращает список метаданных для последующих шагов.
    """
    log.info("→ applications: 40 with personal_data/education/preferences/achievements")
    apps: list[dict[str, Any]] = []
    universities_rows: list[dict[str, Any]] = []
    async with pool.acquire() as c:
        # email lookup
        email_by_id = {
            r["id"]: r["email"]
            for r in await c.fetch("SELECT id, email FROM users WHERE id = ANY($1::uuid[])", candidates)
        }
        # univ_id lookup
        univ_rows = await c.fetch("SELECT id FROM universities ORDER BY name")
        univ_ids = [r["id"] for r in univ_rows]

        # program_id → university_id map
        prog_to_univ: dict[uuid.UUID, uuid.UUID] = {}
        for r in await c.fetch("SELECT id, university_id FROM programs"):
            prog_to_univ[r["id"]] = r["university_id"]

        for i, cand_id in enumerate(candidates):
            status = STATUS_PLAN[i]
            email = email_by_id[cand_id]
            is_male = (i % 2 == 0)
            fn_pool = KZ_FIRST_NAMES_M if is_male else KZ_FIRST_NAMES_F
            first_name = fn_pool[i % len(fn_pool)]
            last_name = KZ_LAST_NAMES[i % len(KZ_LAST_NAMES)]
            full_name = f"{first_name} {last_name}"
            region = REGIONS[i % len(REGIONS)]
            social = weighted_choice(SOCIAL_STATUSES, SOCIAL_WEIGHTS)
            birth_date = datetime(2007, random.randint(1, 12), random.randint(1, 28)).date()

            # Программа
            p_idx, program_id = pick_program(i, programs)
            university_id = prog_to_univ[program_id]
            direction = program_to_direction(p_idx)

            # ENT/GPA — варьируем
            ent_score = random.randint(60, 140)
            gpa = round(random.uniform(2.5, 4.0), 2)
            grad_year = 2025 + random.randint(0, 1)

            # Мотивация (DRAFT — пусто)
            if status == "DRAFT":
                motivation = ""
                essay = ""
            else:
                motivation = random_motivation(direction, full_name)
                essay = (
                    f"Я родился в семье, где образование всегда ценилось высоко. "
                    f"Учился в {random.choice(SCHOOLS)}, окончил с GPA {gpa}. "
                    f"Сдал ЕНТ на {ent_score} баллов. "
                    f"Активно участвовал в школьной жизни и хочу продолжать учёбу."
                )

            # IIN из users
            user_iin = await c.fetchval("SELECT iin FROM users WHERE id = $1", cand_id)

            # applications
            app_id = uuid.uuid4()
            now = datetime.now(timezone.utc).replace(tzinfo=None)
            submitted_at = (
                now - timedelta(days=random.randint(1, 30))
                if status != "DRAFT" else None
            )
            await c.execute(
                "INSERT INTO applications "
                "(id, user_id, user_email, iin, status, current_step, submitted_at, "
                " comment, created_at, updated_at, essay, motivation_letter) "
                "VALUES ($1, $2, $3, $4, $5, $6, $7, NULL, $8, $9, $10, $11)",
                app_id, cand_id, email, user_iin, status,
                "REVIEW" if status != "DRAFT" else "PERSONAL",
                submitted_at, now - timedelta(days=35), now,
                essay, motivation,
            )

            # personal_data
            await c.execute(
                "INSERT INTO personal_data "
                "(application_id, first_name, last_name, patronymic, birth_date, "
                " gender, phone, city, address, nationality, social_status, region_of_residence) "
                "VALUES ($1, $2, $3, NULL, $4, $5, $6, $7, $8, 'KZ', $9, $10)",
                app_id, first_name, last_name, birth_date,
                "MALE" if is_male else "FEMALE",
                gen_phone(),
                region.split()[0],  # city — упрощённо
                f"ул. {random.choice(['Абая', 'Достык', 'Сейфуллина', 'Жибек Жолы'])}, {random.randint(1, 200)}",
                social, region,
            )

            # education
            await c.execute(
                "INSERT INTO education "
                "(application_id, school_name, graduation_year, gpa, ent_score, ent_certificate_num, ent_profile) "
                "VALUES ($1, $2, $3, $4, $5, $6, $7)",
                app_id, random.choice(SCHOOLS), grad_year, gpa, ent_score,
                f"ENT-{random.randint(100000, 999999)}",
                random.choice(ENT_PROFILES),
            )

            # preferences (priority 1 — основной выбор; для половины + priority 2)
            await c.execute(
                "INSERT INTO preferences (application_id, priority, region_id, university_id, program_id) "
                "VALUES ($1, 1, $2, $3, $4)",
                app_id, region.split()[0].upper(), university_id, program_id,
            )
            if random.random() < 0.4:
                # вторичный приоритет — другая программа
                p_idx2, prog2 = pick_program((i + 7) % len(programs), programs)
                if prog2 != program_id:
                    await c.execute(
                        "INSERT INTO preferences (application_id, priority, region_id, university_id, program_id) "
                        "VALUES ($1, 2, $2, $3, $4)",
                        app_id, region.split()[0].upper(), prog_to_univ[prog2], prog2,
                    )

            # achievements: ~50% заявок
            num_ach = 0
            if status != "DRAFT" and random.random() < 0.5:
                num_ach = random.randint(1, 3)
                used = random.sample(ACHIEVEMENT_TEMPLATES, num_ach)
                for sort_order, t in enumerate(used, start=1):
                    cat, title, org, subj, lvl, res = t
                    await c.execute(
                        "INSERT INTO achievements "
                        "(application_id, sort_order, category, title, organizer, "
                        " subject_area, achievement_level, result, achievement_year, description) "
                        "VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NULL)",
                        app_id, sort_order, cat, title, org, subj, lvl, res,
                        random.randint(grad_year - 2, grad_year),
                    )

            apps.append({
                "idx": i,
                "id": app_id,
                "user_id": cand_id,
                "name": full_name,
                "region": region,
                "status": status,
                "program_idx": p_idx,
                "direction": direction,
                "ent": ent_score, "gpa": gpa, "ach_count": num_ach,
                "social": social, "motivation": motivation,
            })
    return apps


async def overwrite_plagiarism_motivations(pool: asyncpg.Pool, apps: list[dict[str, Any]]) -> None:
    """Перезаписывает motivation_letter для заявок из PLAGIARISM_PAIRS на специально похожие тексты."""
    log.info("→ plagiarism pairs: rewrite motivation_letter for 4 apps")
    async with pool.acquire() as c:
        for (a, b), texts in zip(PLAGIARISM_PAIRS, [PLAGIARISM_TEXTS[p] for p in PLAGIARISM_PAIRS]):
            await c.execute(
                "UPDATE applications SET motivation_letter = $1 WHERE id = $2",
                texts["a"], apps[a]["id"],
            )
            await c.execute(
                "UPDATE applications SET motivation_letter = $1 WHERE id = $2",
                texts["b"], apps[b]["id"],
            )
            apps[a]["motivation"] = texts["a"]
            apps[b]["motivation"] = texts["b"]


async def run_plagiarism_for_pairs(apps: list[dict[str, Any]]) -> dict[int, list[Any]]:
    """
    Двухпроходная схема:
    1) Сохранить embedding'и всех 4 пары-апов (через check_motivation —
       побочно сохраняет, потенциально находит уже сохранённые).
    2) Перепрогнать find_similar для всех 4 (теперь все embeddings уже в БД,
       и каждый видит каждого другого).
    Это критично для пары (a, b), где a сохранён ДО b — иначе a остаётся
    без warning'а.
    """
    from app.services.plagiarism_service import _cosine_top_k, _load_others, SIMILARITY_THRESHOLD, TOP_K
    import numpy as np

    log.info("→ plagiarism pass 1: compute + store embeddings for 4 apps")
    pair_idxs: list[int] = []
    for a, b in PLAGIARISM_PAIRS:
        pair_idxs.extend([a, b])

    for idx in pair_idxs:
        app = apps[idx]
        async with AsyncSessionLocal() as session:
            await check_motivation(session, app["id"], app["motivation"])

    log.info("→ plagiarism pass 2: find matches now that all 4 embeddings are stored")
    matches_by_idx: dict[int, list[Any]] = {}
    async with AsyncSessionLocal() as session:
        # Загружаем все embedding'и из таблицы один раз — у нас их всего 4.
        from sqlalchemy import select
        from app.models.analysis import MotivationEmbedding
        rows = list((await session.execute(select(MotivationEmbedding))).scalars().all())
        by_app = {r.application_id: r for r in rows}

        for idx in pair_idxs:
            app = apps[idx]
            self_row = by_app.get(app["id"])
            if not self_row:
                matches_by_idx[idx] = []
                continue
            others = [r for r in rows if r.application_id != app["id"]]
            new_vec = np.asarray(self_row.embedding, dtype=np.float64)
            matches = _cosine_top_k(
                new_vec, others, top_k=TOP_K, threshold=SIMILARITY_THRESHOLD
            )
            matches_by_idx[idx] = matches
            log.info(
                f"   app[{idx}] {app['name']}: {len(matches)} match(es)"
                + (f" — top: {round(matches[0].similarity, 3)}" if matches else "")
            )
    return matches_by_idx


async def seed_ai_analysis(
    pool: asyncpg.Pool,
    apps: list[dict[str, Any]],
    plagiarism_matches: dict[int, list[Any]],
) -> None:
    """Сидим ai_analysis.analysis_results для всех submitted+ заявок."""
    log.info("→ ai_analysis.analysis_results for non-DRAFT applications")
    inserted = 0
    async with pool.acquire() as c:
        for app in apps:
            if app["status"] == "DRAFT":
                continue
            analysis = derive_ai_analysis(
                app["ent"], app["gpa"], app["ach_count"],
                app["motivation"], app["social"],
            )
            # Plagiarism warnings — добавляем для пар
            if app["idx"] in plagiarism_matches:
                for m in plagiarism_matches[app["idx"]]:
                    analysis["consistency_warnings"].append(format_warning(m))
            await c.execute(
                "INSERT INTO ai_analysis.analysis_results "
                "(id, application_id, structured_output, model_version, generated_at, status) "
                "VALUES ($1, $2, $3::jsonb, $4, NOW(), 'SUCCESS')",
                uuid.uuid4(), app["id"], json.dumps(analysis, ensure_ascii=False),
                "gemini-2.5-flash (seed)",
            )
            inserted += 1
    log.info(f"   inserted {inserted} ai_analysis records")


async def seed_review_assessments(
    pool: asyncpg.Pool, apps: list[dict[str, Any]], reviewers: list[uuid.UUID],
) -> None:
    """Создаёт review_assessments для UNDER_REVIEW+ статусов."""
    log.info("→ review_assessments for UNDER_REVIEW+/APPROVED/REJECTED/WAITING_DOCUMENTS")
    plan = {
        "UNDER_REVIEW": "PARTIAL",   # есть оценки, нет finalize
        "APPROVED": "APPROVE",
        "REJECTED": "REJECT",
        "WAITING_DOCUMENTS": "REQUEST_DOCUMENTS",
    }
    inserted = 0
    async with pool.acquire() as c:
        for app in apps:
            if app["status"] not in plan:
                continue
            kind = plan[app["status"]]
            reviewer_id = reviewers[app["idx"] % len(reviewers)]

            # Скоры: total_score чуть отличается от ai_score
            ai_total = derive_ai_analysis(
                app["ent"], app["gpa"], app["ach_count"],
                app["motivation"], app["social"],
            )["score"]
            total_score = max(0, min(100, ai_total + random.randint(-12, 12)))

            if kind == "PARTIAL":
                recommendation = random.choice(["APPROVE", "REJECT", "REQUEST_DOCUMENTS"])
            else:
                recommendation = kind

            # review_assignments + review_assessments
            await c.execute(
                "INSERT INTO review_assignments "
                "(id, application_id, reviewer_id, assigned_by, assigned_at) "
                "VALUES ($1, $2, $3, $3, NOW() - INTERVAL '20 days')",
                uuid.uuid4(), app["id"], reviewer_id,
            )

            justifications = {
                "APPROVE": "Кандидат демонстрирует сильные академические показатели и осмысленную мотивацию.",
                "REJECT": "Слабые академические показатели, мотивационное письмо поверхностное.",
                "REQUEST_DOCUMENTS": "Не хватает части документов для полной оценки заявки.",
            }
            decided_at = (
                datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(days=random.randint(1, 10))
                if kind != "PARTIAL" else None
            )
            await c.execute(
                "INSERT INTO review_assessments "
                "(id, application_id, reviewer_id, recommendation, justification, "
                " final_status, decided_by, decided_at, total_score, ai_score, "
                " created_at, updated_at) "
                "VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())",
                uuid.uuid4(), app["id"], reviewer_id, recommendation,
                justifications[recommendation],
                app["status"] if kind != "PARTIAL" else None,
                reviewer_id if kind != "PARTIAL" else None,
                decided_at, total_score, ai_total,
            )
            inserted += 1
    log.info(f"   inserted {inserted} review_assessments")


async def verify(pool: asyncpg.Pool) -> None:
    log.info("→ verify counts")
    async with pool.acquire() as c:
        for tbl in [
            "universities", "programs", "users",
            "applications", "personal_data", "education", "preferences", "achievements",
            "review_assignments", "review_assessments",
            "ai_analysis.analysis_results", "ai_analysis.motivation_embeddings",
        ]:
            n = await c.fetchval(f"SELECT count(*) FROM {tbl}")
            log.info(f"   {tbl:42s} = {n}")
        log.info("   --- by status ---")
        for r in await c.fetch(
            "SELECT status, count(*) FROM applications "
            "WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'seed-%@bolashaq.test') "
            "GROUP BY status ORDER BY status"
        ):
            log.info(f"   {r['status']:20s} = {r['count']}")
        log.info("   --- by region ---")
        for r in await c.fetch(
            "SELECT pd.region_of_residence, count(*) FROM applications a "
            "JOIN personal_data pd ON pd.application_id=a.id "
            "WHERE a.user_id IN (SELECT id FROM users WHERE email LIKE 'seed-%@bolashaq.test') "
            "GROUP BY 1 ORDER BY 2 DESC"
        ):
            log.info(f"   {r['region_of_residence']:30s} = {r['count']}")


async def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--clean", action="store_true", help="drop seed data first")
    args = parser.parse_args()

    pool = await get_pg_pool()
    try:
        if args.clean:
            await clean_seeded_data(pool)

        programs = await seed_catalog(pool)
        reviewers, candidates = await seed_users(pool)
        apps = await seed_applications(pool, candidates, programs)
        await overwrite_plagiarism_motivations(pool, apps)
        plagiarism_matches = await run_plagiarism_for_pairs(apps)
        await seed_ai_analysis(pool, apps, plagiarism_matches)
        await seed_review_assessments(pool, apps, reviewers)
        await verify(pool)
        log.info("\n✓ seed completed")
    finally:
        await pool.close()


if __name__ == "__main__":
    asyncio.run(main())
