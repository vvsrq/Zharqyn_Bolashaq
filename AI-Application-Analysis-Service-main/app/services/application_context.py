"""
Сбор полного контекста заявки для AI-анализа.

Раньше в LLM уезжали только essay + motivation_letter, а Gemini просили
оценить ЕНТ/GPA/соц.статус/достижения — данных для которых не было.
Теперь все структурные поля подтягиваются из общей Postgres и передаются
в промпт отдельным блоком.
"""
from __future__ import annotations

import logging
from dataclasses import dataclass, field
from typing import Optional
from uuid import UUID

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

logger = logging.getLogger(__name__)


@dataclass
class Achievement:
    title: str
    category: Optional[str] = None
    organizer: Optional[str] = None
    subject_area: Optional[str] = None
    level: Optional[str] = None
    result: Optional[str] = None
    year: Optional[int] = None
    description: Optional[str] = None


@dataclass
class ApplicationContext:
    application_id: UUID
    essay: str = ""
    motivation_letter: str = ""
    ent_score: Optional[int] = None
    ent_profile: Optional[str] = None
    gpa: Optional[float] = None
    school_name: Optional[str] = None
    graduation_year: Optional[int] = None
    social_status: Optional[str] = None
    region: Optional[str] = None
    city: Optional[str] = None
    birth_date: Optional[str] = None
    achievements: list[Achievement] = field(default_factory=list)


class ApplicationNotFoundError(LookupError):
    pass


async def load_application_context(db: AsyncSession, application_id: UUID) -> ApplicationContext:
    """
    Подтягивает всё нужное для AI-оценки из applications + education + personal_data + achievements.
    Кидает ApplicationNotFoundError если заявки нет.
    """
    base_row = (
        await db.execute(
            text(
                """
                SELECT a.essay,
                       a.motivation_letter,
                       e.ent_score,
                       e.ent_profile,
                       e.gpa,
                       e.school_name,
                       e.graduation_year,
                       pd.social_status,
                       pd.region_of_residence,
                       pd.city,
                       pd.birth_date
                FROM applications a
                LEFT JOIN education      e  ON e.application_id  = a.id
                LEFT JOIN personal_data  pd ON pd.application_id = a.id
                WHERE a.id = :app_id
                """
            ),
            {"app_id": application_id},
        )
    ).first()

    if not base_row:
        raise ApplicationNotFoundError(str(application_id))

    achievement_rows = (
        await db.execute(
            text(
                """
                SELECT title, category, organizer, subject_area,
                       achievement_level, result, achievement_year, description
                FROM achievements
                WHERE application_id = :app_id
                ORDER BY sort_order ASC NULLS LAST, achievement_year DESC NULLS LAST
                """
            ),
            {"app_id": application_id},
        )
    ).all()

    achievements = [
        Achievement(
            title=row[0] or "",
            category=row[1],
            organizer=row[2],
            subject_area=row[3],
            level=row[4],
            result=row[5],
            year=row[6],
            description=row[7],
        )
        for row in achievement_rows
    ]

    return ApplicationContext(
        application_id=application_id,
        essay=base_row[0] or "",
        motivation_letter=base_row[1] or "",
        ent_score=base_row[2],
        ent_profile=base_row[3],
        gpa=float(base_row[4]) if base_row[4] is not None else None,
        school_name=base_row[5],
        graduation_year=base_row[6],
        social_status=base_row[7],
        region=base_row[8],
        city=base_row[9],
        birth_date=str(base_row[10]) if base_row[10] is not None else None,
        achievements=achievements,
    )
