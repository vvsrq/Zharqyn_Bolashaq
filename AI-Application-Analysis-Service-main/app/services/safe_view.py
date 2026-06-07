"""
Чтобы дать LLM писать произвольный SQL без риска утечки PII, мы
строго ограничиваем её одной view — `public.applications_safe`.

Колонки PII (essay, motivation_letter, phone, address, iin, user_email,
ent_certificate_num) во view НЕ ВКЛЮЧЕНЫ. Даже если валидатор пропустит
что-то — физически достать PII из этой view нельзя.

Запускается из main.lifespan один раз на старте.
"""
from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine


SAFE_VIEW_NAME = "applications_safe"

SAFE_VIEW_DDL = """
CREATE OR REPLACE VIEW public.applications_safe AS
SELECT
    a.id AS application_id,
    NULLIF(TRIM(CONCAT_WS(' ', pd.last_name, pd.first_name)), '') AS applicant_name,
    pd.first_name        AS first_name,
    pd.last_name         AS last_name,
    pd.gender            AS gender,
    pd.birth_date        AS birth_date,
    pd.nationality       AS nationality,
    pd.city              AS city,
    pd.region_of_residence AS region,
    pd.social_status     AS social_status,
    e.school_name        AS school_name,
    e.graduation_year    AS graduation_year,
    e.gpa                AS gpa,
    e.ent_score          AS ent_score,
    e.ent_profile        AS ent_profile,
    a.status             AS status,
    a.current_step       AS current_step,
    a.submitted_at       AS submitted_at,
    a.created_at         AS created_at,
    a.updated_at         AS updated_at,
    pr.program_id        AS priority_program_id,
    p.program_code       AS program_code,
    p.program_name       AS program_name,
    p.degree             AS program_degree,
    ra.ai_score          AS ai_score,
    ra.total_score       AS reviewer_total_score,
    ra.recommendation    AS recommendation,
    ra.final_status      AS final_status,
    ra.decided_at        AS decided_at,
    (SELECT COUNT(*) FROM achievements ach WHERE ach.application_id = a.id) AS achievements_count
FROM applications a
LEFT JOIN personal_data pd ON pd.application_id = a.id
LEFT JOIN education      e  ON e.application_id  = a.id
LEFT JOIN preferences    pr ON pr.application_id = a.id AND pr.priority = 1
LEFT JOIN programs       p  ON p.id = pr.program_id
LEFT JOIN review_assessments ra ON ra.application_id = a.id
WHERE a.status <> 'DRAFT';
"""


# Описание колонок для промпта LLM (compact DDL).
SAFE_VIEW_SCHEMA_DOC = """
TABLE: applications_safe (read-only view, no PII)

COLUMNS:
  application_id        UUID         -- идентификатор заявки
  applicant_name        TEXT         -- "Фамилия Имя", может быть NULL
  first_name            TEXT
  last_name             TEXT
  gender                TEXT         -- 'MALE' | 'FEMALE' | NULL
  birth_date            DATE
  nationality           TEXT
  city                  TEXT
  region                TEXT         -- область / регион проживания
  social_status         TEXT         -- 'ORPHAN' | 'LARGE_FAMILY' | 'DISABLED' | 'LOW_INCOME' | 'NORMAL' | NULL
  school_name           TEXT
  graduation_year       INT
  gpa                   NUMERIC(4,2) -- средний балл аттестата
  ent_score             INT          -- балл ЕНТ (0..140)
  ent_profile           TEXT         -- профиль ЕНТ
  status                TEXT         -- 'SUBMITTED' | 'ENT_VERIFIED' | 'UNDER_REVIEW' | 'WAITING_DOCUMENTS' | 'APPROVED' | 'REJECTED'
  current_step          INT
  submitted_at          TIMESTAMPTZ
  created_at            TIMESTAMPTZ
  updated_at            TIMESTAMPTZ
  priority_program_id   UUID         -- программа первого приоритета
  program_code          TEXT
  program_name          TEXT
  program_degree        TEXT         -- 'BACHELOR' | 'MASTER' | ...
  ai_score              INT          -- 0..100, оценка AI
  reviewer_total_score  INT          -- 0..100, итоговый балл рецензента
  recommendation        TEXT         -- 'APPROVE' | 'REJECT' | 'REQUEST_DOCUMENTS' | NULL
  final_status          TEXT
  decided_at            TIMESTAMPTZ
  achievements_count    INT          -- кол-во достижений у заявителя

NOTES:
  - DRAFT-заявки во view не попадают.
  - Поля essay, motivation_letter, phone, address, iin, user_email НЕ ДОСТУПНЫ — это PII.
  - Для "общего скора" предпочтительно COALESCE(reviewer_total_score, ai_score).
"""


async def ensure_safe_view(engine: AsyncEngine) -> None:
    """
    Проверяет, что view `applications_safe` существует и доступна AI-сервису.
    View создаётся в infra/postgres/init/01-init-ai-user.sh суперпользователем.
    Конкретно AI-сервис не имеет прав CREATE на схеме public.
    """
    import logging
    logger = logging.getLogger(__name__)
    async with engine.connect() as conn:
        result = await conn.execute(
            text(
                "SELECT 1 FROM information_schema.views "
                "WHERE table_schema = 'public' AND table_name = 'applications_safe'"
            )
        )
        if result.fetchone():
            logger.info("applications_safe view is ready")
        else:
            logger.error(
                "applications_safe view does NOT exist! "
                "Run the SQL from infra/postgres/init/01-init-ai-user.sh as superuser "
                "or execute: CREATE VIEW public.applications_safe AS ...; GRANT SELECT ON public.applications_safe TO ai_service;"
            )
