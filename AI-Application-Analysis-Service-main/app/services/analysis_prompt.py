"""
Промпт для AI-анализа заявки. Берёт полный ApplicationContext и
формирует структурированный текст для Gemini: отдельные секции под
числовые данные (ЕНТ/GPA/соц.статус), достижения и тексты.
"""
from __future__ import annotations

from app.services.application_context import ApplicationContext


_SCORING_RULES = """
SCORING RULES (Kazakhstan grant context):

ENT_SCORE (0-25):
  - 130-140 → 22-25
  - 110-129 → 16-21
  - 90-109  → 10-15
  - 70-89   →  5-9
  - 1-69    →  1-4
  - NULL    →  0  (and add ENT_SCORE_DATA_MISSING to missing_information_flags)

GPA (0-15):
  - 4.8-5.0 → 13-15
  - 4.5-4.79 → 10-12
  - 4.0-4.49 →  7-9
  - 3.5-3.99 →  4-6
  - 3.0-3.49 →  2-3
  - <3.0     →  1
  - NULL     →  0  (and add GPA_DATA_MISSING)

ACHIEVEMENTS (0-20):
  - Учитывай и формальные достижения из списка, и упоминания в эссе.
  - INTERNATIONAL + WINNER/GOLD → +6..+10 за позицию; REPUBLICAN → +4..+7; REGIONAL → +2..+4; SCHOOL → +1.
  - Если достижений нет вообще (ни в списке, ни в эссе) → 0..2.

MOTIVATION (0-25):
  - Качество мотивационного письма: логичность, конкретика, связь с выбранной программой/целями.
  - Пустое или односложное письмо → 0..5.

SOCIAL_STATUS (0-15):
  - ORPHAN, DISABLED, LARGE_FAMILY, LOW_INCOME → 12-15
  - NORMAL → 3-5
  - NULL  → 0  (and add SOCIAL_STATUS_DATA_MISSING)

ВАЖНО: ставь 0 ТОЛЬКО для конкретного критерия с отсутствующими данными.
Другие критерии оценивай нормально, даже если этот ноль.
"""


def _fmt_optional(value, fmt: str = "{}") -> str:
    if value is None or value == "":
        return "—"
    return fmt.format(value)


def _format_achievements(context: ApplicationContext) -> str:
    if not context.achievements:
        return "— нет формальных достижений в списке —"
    lines: list[str] = []
    for idx, ach in enumerate(context.achievements, start=1):
        meta_bits = []
        if ach.category:
            meta_bits.append(ach.category)
        if ach.level:
            meta_bits.append(ach.level)
        if ach.result:
            meta_bits.append(ach.result)
        meta = "/".join(meta_bits) if meta_bits else "—"
        year = f", {ach.year}" if ach.year else ""
        subject = f" [{ach.subject_area}]" if ach.subject_area else ""
        organizer = f" — {ach.organizer}" if ach.organizer else ""
        line = f"{idx}. [{meta}] {ach.title}{subject}{organizer}{year}"
        if ach.description:
            line += f"\n   Description: {ach.description[:400]}"
        lines.append(line)
    return "\n".join(lines)


def build_application_prompt(context: ApplicationContext) -> str:
    """
    Собирает финальный промпт для Gemini.
    Возвращает готовую строку.
    """
    structured = (
        f"ENT score: {_fmt_optional(context.ent_score, '{}/140')}"
        f" (profile: {_fmt_optional(context.ent_profile)})\n"
        f"GPA: {_fmt_optional(context.gpa, '{:.2f}/5.0')}\n"
        f"School: {_fmt_optional(context.school_name)}"
        f" (graduated: {_fmt_optional(context.graduation_year)})\n"
        f"Social status: {_fmt_optional(context.social_status)}\n"
        f"Region: {_fmt_optional(context.region)}, city: {_fmt_optional(context.city)}\n"
        f"Birth date: {_fmt_optional(context.birth_date)}"
    )

    return (
        "You are an AI assistant helping a human reviewer evaluate educational grant "
        "applications in Kazakhstan.\n"
        "CRITICAL: This score is a starting point for the human reviewer, NOT a decision. "
        "The reviewer will set their own scores and may override yours.\n\n"
        "Evaluate the applicant based on 5 criteria:\n"
        "1. ENT_SCORE (0-25)\n"
        "2. GPA (0-15)\n"
        "3. ACHIEVEMENTS (0-20)\n"
        "4. MOTIVATION (0-25)\n"
        "5. SOCIAL_STATUS (0-15)\n\n"
        f"{_SCORING_RULES}\n"
        "RULES:\n"
        "- Provide `per_criterion_reasoning` with EXACTLY ONE sentence per criterion explaining the score.\n"
        "- Use the STRUCTURED APPLICATION DATA section for ENT/GPA/SOCIAL_STATUS — do NOT say they are missing if numbers are present.\n"
        "- Add to `missing_information_flags` only the criteria whose source data is NULL.\n\n"
        "Return ONLY valid JSON with this exact structure:\n"
        "{{\n"
        '  "summary": "string",\n'
        '  "extracted_achievements": ["string"],\n'
        '  "stated_goals": "string",\n'
        '  "missing_information_flags": ["string"],\n'
        '  "consistency_warnings": ["string"],\n'
        '  "reviewer_support_notes": "string",\n'
        '  "score": 0,\n'
        '  "per_criterion_scores": {{"ENT_SCORE": 0, "GPA": 0, "ACHIEVEMENTS": 0, "MOTIVATION": 0, "SOCIAL_STATUS": 0}},\n'
        '  "per_criterion_reasoning": {{"ENT_SCORE": "string", "GPA": "string", "ACHIEVEMENTS": "string", "MOTIVATION": "string", "SOCIAL_STATUS": "string"}}\n'
        "}}\n\n"
        "=== STRUCTURED APPLICATION DATA ===\n"
        f"{structured}\n\n"
        f"=== ACHIEVEMENTS LIST ({len(context.achievements)}) ===\n"
        f"{_format_achievements(context)}\n\n"
        "=== ESSAY (free-form, about the applicant) ===\n"
        f"{context.essay or '—'}\n\n"
        "=== MOTIVATION LETTER ===\n"
        f"{context.motivation_letter or '—'}\n"
    )
