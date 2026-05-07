# app/services/manager_prompts.py
"""
Промпты для AI-помощника менеджера: NL2SQL (выбор шаблона + параметры)
и second-pass суммаризация результатов в человеко-читаемый ответ.
"""
from __future__ import annotations

from typing import Any, Dict, List


_TEMPLATE_GUIDE = """
Available SQL templates (you MUST pick exactly one of these names, or null):

1. top_by_region — top applications from a specific region.
   Params: region (string, e.g. "Алматы", "Астана", "Шымкент"), limit (int, default 10).
   Use when user asks "топ из <region>", "кандидаты из <region>", "лучшие <region>".

2. top_overall — top applications overall, no region filter.
   Params: limit (int, default 10).
   Use for "топ-N", "лучшие в наборе", "сильнейшие кандидаты".

3. by_recommendation — applications grouped by reviewer's recommendation value.
   Params: recommendation (one of: APPROVE, REJECT, REQUEST_DOCUMENTS), limit (int, default 20).
   Use when user asks who reviewer recommended TO approve / reject / request docs from.

4. by_status — applications in a specific application status.
   Params: status (one of: SUBMITTED, ENT_VERIFIED, UNDER_REVIEW, APPROVED, REJECTED, WAITING_DOCUMENTS), limit (int, default 20).
   Use for FINAL state queries like "кого одобрили", "кого отклонили", "кто ждёт документы", "на рассмотрении".

5. by_program — applications targeting a specific program (priority=1 preference).
   Params: program_query (string — fragment of program code or program name), limit (int, default 20).
   Use when user mentions a specific program name or code.

6. search_by_name — find applications by applicant's first or last name.
   Params: name_pattern (string), limit (int, default 20).
   Use when user provides a personal name.

DISAMBIGUATION HINTS:
- "кого отклонили" → by_status with status=REJECTED  (final outcome)
- "кого рекомендовал отклонить" → by_recommendation with recommendation=REJECT
- "кого одобрили" → by_status with status=APPROVED
- "кого рекомендовал одобрить" → by_recommendation with recommendation=APPROVE
- "сколько заявок из Алматы" — pick top_by_region with limit=50, the count will be derived in summarization

If the user's query does NOT clearly map to any template (weather, jokes, generic chat,
queries about PII like phones/addresses/essays), return:
  {{"template": null, "reason": "<short reason in user's language>"}}
"""


_FEW_SHOT = """
EXAMPLES:

User: "Покажи топ-5 заявок из Алматы"
Output: {{"template": "top_by_region", "params": {{"region": "Алматы", "limit": 5}}}}

User: "Кто самые сильные кандидаты в наборе?"
Output: {{"template": "top_overall", "params": {{"limit": 10}}}}

User: "Кого рецензенты рекомендовали к одобрению?"
Output: {{"template": "by_recommendation", "params": {{"recommendation": "APPROVE", "limit": 20}}}}

User: "Сколько заявок отклонено?"
Output: {{"template": "by_status", "params": {{"status": "REJECTED", "limit": 50}}}}

User: "Покажи кандидатов на Computer Science"
Output: {{"template": "by_program", "params": {{"program_query": "Computer Science", "limit": 20}}}}

User: "Заявка Алмата Сейтжанова"
Output: {{"template": "search_by_name", "params": {{"name_pattern": "Сейтжанов", "limit": 20}}}}

User: "Кто ждёт документы?"
Output: {{"template": "by_status", "params": {{"status": "WAITING_DOCUMENTS", "limit": 30}}}}

User: "Покажи мне essay Алмата"
Output: {{"template": null, "reason": "Тексты эссе и мотивационных писем не выдаются через ассистента — это персональные данные."}}

User: "Какая погода в Астане?"
Output: {{"template": null, "reason": "Я отвечаю только на вопросы о заявках на платформе."}}
"""


PROMPT_NL2SQL = (
    "You are the SQL-template router for a grant-application admin AI.\n"
    "Given a manager's natural-language query (Russian, Kazakh, or English),\n"
    "select EXACTLY ONE template and extract its parameters as JSON.\n"
    "Respond with ONLY valid JSON, no markdown.\n\n"
    f"{_TEMPLATE_GUIDE}\n"
    f"{_FEW_SHOT}\n"
    "OUTPUT SCHEMA:\n"
    '  {{"template": "top_by_region" | "top_overall" | "by_recommendation" |\n'
    '              "by_status" | "by_program" | "search_by_name" | null,\n'
    '   "params": {{ ... }} | null,\n'
    '   "reason": "string (only when template is null)"}}\n\n'
    "USER QUERY: {query}\n"
)


def build_nl2sql_prompt(query: str) -> str:
    return PROMPT_NL2SQL.format(query=query)


_SUMMARY_RULES = """
RULES for the answer text:
- Reply in the user's language (auto-detect from the query). Russian by default.
- Be concise: 1-3 sentences + a short list of top results (max 5 items).
- For each listed application use ONLY: applicant_name, region (if known),
  program_name (if known), reviewer_total_score (or ai_score if total is null),
  recommendation (if known).
- NEVER invent fields. NEVER mention essay, motivation letter, phone, email, IIN.
- If results are empty, say "По вашему запросу заявок не найдено." and suggest
  reformulating (different region, different status, etc).
- If the count exceeds the listed sample, mention "всего N результатов".
"""


def build_summary_prompt(
    query: str, template_name: str, params: Dict[str, Any], rows: List[Dict[str, Any]]
) -> str:
    import json
    rows_json = json.dumps(rows, ensure_ascii=False, default=str)
    params_json = json.dumps(params, ensure_ascii=False)
    return (
        "You are an AI assistant for a grant program manager.\n"
        f"The manager asked: {query!r}\n"
        f"Template chosen: {template_name}\n"
        f"Params: {params_json}\n"
        f"Total rows returned: {len(rows)}\n\n"
        f"DATA (whitelist fields only):\n{rows_json}\n\n"
        f"{_SUMMARY_RULES}\n"
        "Write the answer text now. Plain text, no markdown, no JSON wrapper."
    )


def build_refusal_answer(reason: str) -> str:
    """
    Финальный ответ для случая, когда NL2SQL вернул template=null.
    Включает примеры допустимых запросов, чтобы менеджер переформулировал.
    """
    return (
        f"{reason}\n\n"
        "Я могу ответить, например, на:\n"
        "• «покажи топ-5 заявок из Алматы»\n"
        "• «кого рецензенты рекомендовали одобрить»\n"
        "• «сколько заявок в статусе на рассмотрении»\n"
        "• «найди заявку Сейтжанова»"
    )
