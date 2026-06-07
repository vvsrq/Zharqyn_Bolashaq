"""
Prompts для AI-помощника менеджера.

Старая версия использовала жёсткий whitelist шаблонов. Сейчас LLM сама пишет
SELECT поверх единственной view `applications_safe` — все ограничения наложены
на уровне валидатора + view (без PII).
"""
from __future__ import annotations

import json
from typing import Any, Iterable

from app.services.safe_view import SAFE_VIEW_NAME, SAFE_VIEW_SCHEMA_DOC


_FEW_SHOT_SQL = """
EXAMPLES (Postgres, only `applications_safe`, always include LIMIT):
IMPORTANT: For queries about individual applications always include `application_id` in SELECT
           so the frontend can render clickable cards. For pure aggregates (GROUP BY) it is OK to omit it.

User: "Покажи топ-5 заявок из Алматы"
SQL: SELECT application_id, applicant_name, region, ai_score, reviewer_total_score, recommendation, status
     FROM applications_safe
     WHERE region ILIKE '%Алматы%'
     ORDER BY COALESCE(reviewer_total_score, ai_score, 0) DESC NULLS LAST
     LIMIT 5;

User: "5 худших заявок по ЕНТ"
SQL: SELECT application_id, applicant_name, region, ent_score, gpa, status
     FROM applications_safe
     WHERE ent_score IS NOT NULL
     ORDER BY ent_score ASC
     LIMIT 5;

User: "Топ 10 по GPA из Астаны со статусом UNDER_REVIEW"
SQL: SELECT application_id, applicant_name, region, gpa, ent_score, status
     FROM applications_safe
     WHERE region ILIKE '%Астана%' AND status = 'UNDER_REVIEW'
     ORDER BY gpa DESC NULLS LAST
     LIMIT 10;

User: "Сколько заявок в каждом статусе?"
SQL: SELECT status, COUNT(*) AS total
     FROM applications_safe
     GROUP BY status
     ORDER BY total DESC
     LIMIT 50;

User: "Средний AI score по регионам, топ-10"
SQL: SELECT region, ROUND(AVG(ai_score)::numeric, 1) AS avg_ai_score, COUNT(*) AS total
     FROM applications_safe
     WHERE ai_score IS NOT NULL
     GROUP BY region
     ORDER BY avg_ai_score DESC NULLS LAST
     LIMIT 10;

User: "Кого рецензенты рекомендовали одобрить?"
SQL: SELECT application_id, applicant_name, region, reviewer_total_score, ai_score, status
     FROM applications_safe
     WHERE recommendation = 'APPROVE'
     ORDER BY reviewer_total_score DESC NULLS LAST
     LIMIT 25;

User: "Найди заявки Сейтжанова"
SQL: SELECT application_id, applicant_name, region, status, ai_score, reviewer_total_score
     FROM applications_safe
     WHERE last_name ILIKE '%Сейтжанов%' OR first_name ILIKE '%Сейтжанов%'
     ORDER BY last_name, first_name
     LIMIT 25;

User: "Конверсия по регионам — сколько одобрено и отклонено"
SQL: SELECT region,
            COUNT(*) FILTER (WHERE status = 'APPROVED') AS approved,
            COUNT(*) FILTER (WHERE status = 'REJECTED') AS rejected,
            COUNT(*) AS total
     FROM applications_safe
     GROUP BY region
     ORDER BY total DESC
     LIMIT 25;

User: "Покажи мне essay Алмата"
Action: REFUSE — essay/motivation_letter/iin/phone/address/email — это PII, недоступны.

User: "Какая погода в Астане?"
Action: REFUSE — вне домена грантовой платформы.
"""


_PROMPT_RULES = """
You generate ONE Postgres SELECT for the manager analytics view.

HARD RULES:
- Only ONE SELECT statement (CTE `WITH ... SELECT` is OK).
- ONLY table `applications_safe` may appear in FROM/JOIN. No other tables, schemas, or system catalogs.
- Always include `LIMIT` (default 25, max 100). Pick a sensible value from the user's question.
- Never use INSERT/UPDATE/DELETE/CREATE/DROP/ALTER/COPY/GRANT.
- Never reference essay, motivation_letter, phone, address, iin, user_email, ent_certificate_num — they don't exist in the view.
- Use Russian column aliases only when the user asked for a specific name; otherwise keep snake_case identifiers from the view.
- Use ILIKE for case-insensitive text matching ('%fragment%').
- Prefer `COALESCE(reviewer_total_score, ai_score)` when the user just says "score / балл / скор".
- For "топ N" use `ORDER BY ... DESC NULLS LAST LIMIT N`. For "худшие" — ASC.
- IMPORTANT: When selecting individual application rows (not aggregates), ALWAYS include `application_id` in SELECT.
  This is required for the frontend to render clickable application cards.
  Example of an individual-row query: SELECT application_id, applicant_name, ...  
  Example of an aggregate (no application_id needed): SELECT region, COUNT(*) ...

OUT OF SCOPE:
- Off-topic questions (weather, jokes, generic chit-chat).
- Requests for raw PII columns.
- Anything that needs data outside the view.

OUTPUT FORMAT — strict JSON, no markdown, no commentary:
  {{
    "decision": "sql" | "refuse",
    "sql": "SELECT ... LIMIT N;"  (only when decision=sql),
    "reason": "<short reason in user's language>"  (only when decision=refuse)
  }}
"""


def build_sql_prompt(query: str, history: Iterable[dict[str, Any]]) -> str:
    """
    history: последние сообщения чата [{role: "user"|"assistant", content: "..."}].
    Берётся только текст — без applications/sql_used, чтобы LLM понимала контекст
    «а из них в Алматы», но не пыталась повторно «писать SQL по SQL».
    """
    recent = list(history)[-6:]
    history_block = ""
    if recent:
        rendered = []
        for m in recent:
            role = "Manager" if m.get("role") == "user" else "Assistant"
            content = (m.get("content") or "").strip()
            if not content:
                continue
            rendered.append(f"{role}: {content}")
        if rendered:
            history_block = "RECENT CHAT (oldest→newest):\n" + "\n".join(rendered) + "\n\n"

    return (
        "You are the SQL writer for an admin AI assistant on a Kazakhstan grant platform.\n"
        "The manager talks to you in Russian, Kazakh, or English. Generate SQL accordingly.\n\n"
        f"SCHEMA:\n{SAFE_VIEW_SCHEMA_DOC}\n"
        f"{_FEW_SHOT_SQL}\n"
        f"{_PROMPT_RULES}\n"
        f"{history_block}"
        f"USER QUERY: {query}\n"
    )


def build_summary_prompt(
    query: str,
    sql: str,
    rows: list[dict[str, Any]],
    history: Iterable[dict[str, Any]],
) -> str:
    """Второй проход: формулирует человеческий ответ по строкам результата."""
    head = rows[:10]
    rows_json = json.dumps(head, ensure_ascii=False, default=str)
    extra = max(0, len(rows) - len(head))
    recent_pairs = []
    for m in list(history)[-4:]:
        role = "Manager" if m.get("role") == "user" else "Assistant"
        c = (m.get("content") or "").strip()
        if c:
            recent_pairs.append(f"{role}: {c}")
    history_block = ("\nRECENT CHAT:\n" + "\n".join(recent_pairs) + "\n") if recent_pairs else ""

    return (
        "You are an AI assistant for a grant program manager.\n"
        f"Manager asked: {query!r}\n"
        f"You executed SQL:\n{sql}\n"
        f"It returned {len(rows)} row(s); first {len(head)} shown below.\n"
        f"Extra not shown: {extra}.\n\n"
        f"DATA (JSON):\n{rows_json}\n"
        f"{history_block}\n"
        "RULES:\n"
        "- Reply in the manager's language (auto-detect; default Russian).\n"
        "- ALWAYS list each row as a bullet point: \u2022 Name — key fields. Do not skip any rows.\n"
        "- Start with 1 sentence summary (e.g. 'Found 7 applications:'), then list ALL rows from DATA.\n"
        "- For each row mention: name (or region for aggregates), then the most relevant numeric fields.\n"
        "- Mention specific numbers from DATA. Don't invent fields not in DATA.\n"
        "- If rows is empty, say so kindly and suggest reformulating.\n"
        "- Never mention internal column names that look like jargon — phrase naturally.\n"
        "- Do NOT include or mention the SQL query in your reply. The user does not need to see it.\n"
        "- No markdown headers, no JSON wrapper, no code blocks. Plain text + bullet points only.\n"
    )


def build_refusal_answer(reason: str) -> str:
    return (
        f"{reason}\n\n"
        "Я могу, например:\n"
        "• «топ-5 заявок по ЕНТ»\n"
        "• «худшие 10 по GPA»\n"
        "• «средний балл AI по регионам»\n"
        "• «сколько заявок в статусе APPROVED по программе X»\n"
        "• «найди заявку Сейтжанова»"
    )
