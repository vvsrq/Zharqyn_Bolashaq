# app/services/manager_assist.py
"""
NL2SQL поверх whitelist'а параметризованных шаблонов.
Произвольный SQL от LLM не выполняется — только заранее определённые шаблоны.
"""
from __future__ import annotations

import logging
from typing import Any, Dict, List

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.schemas.admin import ApplicationRef

logger = logging.getLogger(__name__)


# Допустимые значения для enum-параметров (валидируются перед подстановкой).
ALLOWED_RECOMMENDATIONS = {"APPROVE", "REJECT", "REQUEST_DOCUMENTS"}
ALLOWED_STATUSES = {
    "DRAFT", "SUBMITTED", "ENT_VERIFIED", "UNDER_REVIEW",
    "APPROVED", "REJECTED", "WAITING_DOCUMENTS",
}

# Базовый SELECT — общий для всех list-шаблонов.
# PII-поля (essay, motivation_letter, phone, address, iin, user_email) не выбираются никогда.
_BASE_SELECT = """
SELECT
    a.id AS application_id,
    TRIM(CONCAT(COALESCE(pd.first_name, ''), ' ', COALESCE(pd.last_name, ''))) AS applicant_name,
    pd.region_of_residence AS region,
    a.status AS status,
    p.program_name AS program_name,
    ra.ai_score AS ai_score,
    ra.total_score AS reviewer_total_score,
    ra.recommendation AS recommendation
FROM applications a
JOIN personal_data pd ON pd.application_id = a.id
LEFT JOIN review_assessments ra ON ra.application_id = a.id
LEFT JOIN preferences pr ON pr.application_id = a.id AND pr.priority = 1
LEFT JOIN programs p ON p.id = pr.program_id
""".strip()

# Все шаблоны исключают DRAFT, чтобы не светить незаконченные заявки.
_BASE_WHERE = "a.status <> 'DRAFT'"

# Стандартный ORDER BY для рейтинговых выдач.
_ORDER_BY_SCORE = (
    "ORDER BY COALESCE(ra.total_score, ra.ai_score, 0) DESC, a.submitted_at DESC NULLS LAST"
)


TEMPLATES: Dict[str, Dict[str, Any]] = {
    "top_by_region": {
        "description": "Топ заявок из конкретного региона по итоговому скору.",
        "params": ["region", "limit"],
        "sql": f"""
            {_BASE_SELECT}
            WHERE {_BASE_WHERE}
              AND pd.region_of_residence ILIKE :region
            {_ORDER_BY_SCORE}
            LIMIT :limit
        """,
    },
    "top_overall": {
        "description": "Топ N заявок по всему набору, без фильтра по региону.",
        "params": ["limit"],
        "sql": f"""
            {_BASE_SELECT}
            WHERE {_BASE_WHERE}
            {_ORDER_BY_SCORE}
            LIMIT :limit
        """,
    },
    "by_recommendation": {
        "description": "Заявки с конкретной рекомендацией рецензента (APPROVE / REJECT / REQUEST_DOCUMENTS).",
        "params": ["recommendation", "limit"],
        "sql": f"""
            {_BASE_SELECT}
            WHERE {_BASE_WHERE}
              AND ra.recommendation = :recommendation
            {_ORDER_BY_SCORE}
            LIMIT :limit
        """,
    },
    "by_status": {
        "description": "Заявки с конкретным статусом (UNDER_REVIEW, APPROVED, REJECTED и т.д.).",
        "params": ["status", "limit"],
        "sql": f"""
            {_BASE_SELECT}
            WHERE {_BASE_WHERE}
              AND a.status = :status
            {_ORDER_BY_SCORE}
            LIMIT :limit
        """,
    },
    "by_program": {
        "description": "Заявки на конкретную программу (поиск по program_code или фрагменту program_name).",
        "params": ["program_query", "limit"],
        "sql": f"""
            {_BASE_SELECT}
            WHERE {_BASE_WHERE}
              AND (p.program_code ILIKE :program_query OR p.program_name ILIKE :program_query)
            {_ORDER_BY_SCORE}
            LIMIT :limit
        """,
    },
    "search_by_name": {
        "description": "Поиск заявок по имени или фамилии кандидата.",
        "params": ["name_pattern", "limit"],
        "sql": f"""
            {_BASE_SELECT}
            WHERE {_BASE_WHERE}
              AND (pd.first_name ILIKE :name_pattern OR pd.last_name ILIKE :name_pattern)
            ORDER BY pd.last_name ASC, pd.first_name ASC
            LIMIT :limit
        """,
    },
}


def list_template_summaries() -> List[Dict[str, Any]]:
    """Сводка для NL2SQL-промпта: имя, описание, параметры."""
    return [
        {"name": name, "description": meta["description"], "params": meta["params"]}
        for name, meta in TEMPLATES.items()
    ]


class TemplateValidationError(ValueError):
    """Параметры от LLM не прошли валидацию."""


def _coerce_limit(raw: Any, default: int = 10, hard_max: int = 50) -> int:
    """Любой limit из LLM приводим в [1, hard_max]."""
    try:
        value = int(raw) if raw is not None else default
    except (TypeError, ValueError):
        value = default
    if value < 1:
        value = 1
    if value > hard_max:
        value = hard_max
    return value


def _coerce_pattern(raw: Any, max_len: int = 100) -> str:
    if not isinstance(raw, str) or not raw.strip():
        raise TemplateValidationError("string parameter is required")
    cleaned = raw.strip()[:max_len]
    # ILIKE с двойным % безопасен (параметризован), но защитим от
    # пользователя, который сам уже подставил %.
    cleaned = cleaned.strip("%")
    if not cleaned:
        raise TemplateValidationError("pattern empty after sanitisation")
    return f"%{cleaned}%"


def _coerce_enum(raw: Any, allowed: set[str], param_name: str) -> str:
    if not isinstance(raw, str):
        raise TemplateValidationError(f"{param_name} must be a string")
    upper = raw.strip().upper()
    if upper not in allowed:
        raise TemplateValidationError(
            f"{param_name}={raw!r} not in {sorted(allowed)}"
        )
    return upper


def build_query_params(template_name: str, raw_params: Dict[str, Any]) -> Dict[str, Any]:
    """
    Валидация и приведение параметров от LLM к безопасным значениям.
    Возвращает dict, готовый для подстановки в text(...) с :name плейсхолдерами.
    """
    if template_name not in TEMPLATES:
        raise TemplateValidationError(f"unknown template: {template_name}")
    expected = set(TEMPLATES[template_name]["params"])

    params: Dict[str, Any] = {}
    if "limit" in expected:
        params["limit"] = _coerce_limit(raw_params.get("limit"))

    if "region" in expected:
        params["region"] = _coerce_pattern(raw_params.get("region"))
    if "program_query" in expected:
        params["program_query"] = _coerce_pattern(raw_params.get("program_query"))
    if "name_pattern" in expected:
        params["name_pattern"] = _coerce_pattern(raw_params.get("name_pattern"))

    if "recommendation" in expected:
        params["recommendation"] = _coerce_enum(
            raw_params.get("recommendation"), ALLOWED_RECOMMENDATIONS, "recommendation"
        )
    if "status" in expected:
        params["status"] = _coerce_enum(
            raw_params.get("status"), ALLOWED_STATUSES, "status"
        )

    return params


async def execute_template(
    session: AsyncSession, template_name: str, raw_params: Dict[str, Any]
) -> tuple[List[ApplicationRef], str]:
    """
    Валидирует параметры, выполняет шаблон, возвращает (rows, audit_string).
    audit_string кладётся в ManagerAssistResponse.sql_used для логов.
    """
    template = TEMPLATES[template_name]
    params = build_query_params(template_name, raw_params)
    sql = template["sql"]

    result = await session.execute(text(sql), params)
    rows: List[ApplicationRef] = []
    for row in result.mappings().all():
        rows.append(ApplicationRef(**dict(row)))

    audit = f"template={template_name} params={params}"
    return rows, audit
