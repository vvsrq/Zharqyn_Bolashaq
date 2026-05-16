# app/services/llm_service.py
import asyncio
import json
import logging

import google.generativeai as genai

from app.core.config import settings
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession

from app.schemas.admin import ApplicationRef, ManagerAssistTurn
from app.schemas.analysis import AIAnalysisLLMOutput
from app.schemas.career import CareerTestResult, CareerTextResult, MotivationDraft
from app.schemas.faq import FaqChatResponse
from app.services.career_prompts import (
    PROMPT_TEST_SUBMIT, PROMPT_TEXT_ANALYZE,
    PROMPT_CHAT_SYSTEM, PROMPT_MOTIVATION_GENERATE
)
from app.services.faq_prompts import build_faq_prompt
from app.services.manager_prompts import (
    build_refusal_answer, build_sql_prompt, build_summary_prompt,
)
from app.services.safe_sql import (
    UnsafeSqlError, ValidatedSql, execute_safe_sql, validate_sql,
)

logger = logging.getLogger(__name__)

class AIServiceConfigurationError(RuntimeError):
    pass

class AIService:
    def __init__(self):
        self._model = None

    def _get_model(self):
        if self._model is not None:
            return self._model

        if not settings.GEMINI_API_KEY:
            raise AIServiceConfigurationError("GEMINI_API_KEY is not configured")

        genai.configure(api_key=settings.GEMINI_API_KEY)
        self._model = genai.GenerativeModel("gemini-2.5-flash")
        return self._model

    @staticmethod
    def _extract_json_text(raw_text: str) -> str:
        cleaned = raw_text.strip()
        if cleaned.startswith("```"):
            cleaned = cleaned.strip("`")
            if cleaned.lower().startswith("json"):
                cleaned = cleaned[4:]
            cleaned = cleaned.strip()
        return cleaned

    @staticmethod
    def _response_text(response) -> str:
        text = getattr(response, "text", None)
        if text:
            return text

        candidates = getattr(response, "candidates",[]) or []
        parts =[]
        for candidate in candidates:
            content = getattr(candidate, "content", None)
            for part in getattr(content, "parts", []) or[]:
                part_text = getattr(part, "text", None)
                if part_text:
                    parts.append(part_text)
        return "\n".join(parts).strip()

    @staticmethod
    def _format_structured_context(ctx: dict | None) -> str:
        """Превращает структурированный контекст заявки в читабельный для LLM блок.
        Если поля нет — печатаем 'не указано', чтобы LLM не путал отсутствие в payload
        с отсутствием в анкете."""
        if not ctx:
            return "(нет структурированных данных)"

        def fmt(value, default="не указано"):
            if value is None or value == "":
                return default
            return str(value)

        achievements = ctx.get("achievements") or []
        if achievements:
            ach_lines = []
            for a in achievements:
                parts = [
                    f"  • {fmt(a.get('title'))} ({fmt(a.get('year'))})",
                    f"category={fmt(a.get('category'))}",
                    f"level={fmt(a.get('level'))}",
                    f"result={fmt(a.get('result'))}",
                ]
                if a.get('description'):
                    parts.append(f"desc={a['description']}")
                ach_lines.append(", ".join(parts))
            achievements_block = "\n".join(ach_lines)
        else:
            achievements_block = "  (нет заявленных достижений)"

        return (
            f"- ЕНТ балл (ent_score): {fmt(ctx.get('ent_score'))} / 140\n"
            f"- Профиль ЕНТ (ent_profile): {fmt(ctx.get('ent_profile'))}\n"
            f"- GPA: {fmt(ctx.get('gpa'))}\n"
            f"- Школа: {fmt(ctx.get('school_name'))} (год выпуска {fmt(ctx.get('graduation_year'))})\n"
            f"- Социальный статус (social_status): {fmt(ctx.get('social_status'), 'NONE')}\n"
            f"- Регион проживания: {fmt(ctx.get('region_of_residence'))}\n"
            f"- Город / гражданство: {fmt(ctx.get('city'))} / {fmt(ctx.get('nationality'))}\n"
            f"- Достижения:\n{achievements_block}\n"
        )

    async def analyze_application(
        self,
        essay_text: str,
        motivation_text: str,
        structured_context: dict | None = None,
    ) -> AIAnalysisLLMOutput:
        """
        Анализирует документы студента, возвращает структурированный JSON со скорингом.
        Расчет `tier` и перепроверка `score` происходят на уровне Python.
        structured_context приходит из RabbitMQ payload и содержит ent_score / gpa /
        achievements / social_status — без него LLM ставит нули.
        """
        context_block = self._format_structured_context(structured_context)

        prompt = (
            "You are an AI assistant helping a human reviewer evaluate educational grant applications in Kazakhstan.\n"
            "CRITICAL: This score is a starting point for the human reviewer, NOT a decision. "
            "The reviewer will set their own scores and may override yours.\n\n"
            "Evaluate the applicant based on 5 criteria:\n"
            "1. ENT_SCORE (0-25) — out of max 140\n"
            "2. GPA (0-15) — typical scale up to 5.0 / 4.0\n"
            "3. ACHIEVEMENTS (0-20) — based on the list of achievements (category/level/result)\n"
            "4. MOTIVATION (0-25) — quality of essay + motivation letter\n"
            "5. SOCIAL_STATUS (0-15) — orphan / large family / disability / low income / rural give bonus\n\n"
            "RULES:\n"
            "- Provide `per_criterion_reasoning` with EXACTLY ONE sentence per criterion explaining the score.\n"
            "- The structured context block below is AUTHORITATIVE for ENT/GPA/achievements/social_status.\n"
            "  If a field there says 'не указано' — only THEN treat it as missing and add to `missing_information_flags`.\n"
            "  If a value is provided (e.g. ent_score=117), use it directly and DO NOT mark as missing.\n"
            "- MOTIVATION score must reflect the actual quality of essay/motivation text below, not just length.\n\n"
            "FEW-SHOT EXAMPLES:\n"
            "Example 1 (STRONG):\n"
            "Context: ent_score=135, gpa=4.0, social_status=ORPHAN, achievements: National Olympiad winner.\n"
            "Output scores: ENT_SCORE: 25, GPA: 15, ACHIEVEMENTS: 20, MOTIVATION: 20, SOCIAL_STATUS: 15. Total Score: 95.\n\n"
            "Example 2 (MEDIUM):\n"
            "Context: ent_score=117, gpa=3.0, social_status=NONE, achievements: school-level olympiad winner.\n"
            "Output scores: ENT_SCORE: 18, GPA: 9, ACHIEVEMENTS: 8, MOTIVATION: 15, SOCIAL_STATUS: 0. Total Score: 50.\n\n"
            "Example 3 (WEAK):\n"
            "Context: ent_score=60, gpa=2.1, social_status=NONE, achievements: none.\n"
            "Output scores: ENT_SCORE: 10, GPA: 5, ACHIEVEMENTS: 0, MOTIVATION: 10, SOCIAL_STATUS: 0. Total Score: 25.\n\n"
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
            "=== STRUCTURED APPLICATION CONTEXT (AUTHORITATIVE) ===\n{context}\n"
            "=== ESSAY ===\n{essay}\n\n"
            "=== MOTIVATION LETTER ===\n{motivation}\n"
        ).format(context=context_block, essay=essay_text, motivation=motivation_text)

        try:
            model = self._get_model()
            response = await asyncio.to_thread(
                model.generate_content,
                prompt,
                generation_config={
                    "temperature": 0.1,
                    "candidate_count": 1,
                    "max_output_tokens": 2048,
                    "response_mime_type": "application/json",
                },
            )
            raw_text = self._response_text(response)
            if not raw_text:
                raise RuntimeError("Gemini returned an empty response")

            payload = json.loads(self._extract_json_text(raw_text))

            # --- Логика ТЗ (Python-side) ---
            # 1. Перепроверяем сумму
            scores = payload.get("per_criterion_scores", {})
            calculated_score = (
                scores.get("ENT_SCORE", 0) + 
                scores.get("GPA", 0) + 
                scores.get("ACHIEVEMENTS", 0) + 
                scores.get("MOTIVATION", 0) + 
                scores.get("SOCIAL_STATUS", 0)
            )
            payload["score"] = calculated_score

            # 2. Вычисляем Tier
            if calculated_score >= 80:
                payload["tier"] = "STRONG"
            elif calculated_score >= 50:
                payload["tier"] = "MEDIUM"
            else:
                payload["tier"] = "WEAK"

            return AIAnalysisLLMOutput.model_validate(payload)
        except Exception as e:
            logger.error(f"Error during LLM analysis: {str(e)}")
            raise   


    async def analyze_career_test(self, answers: dict) -> CareerTestResult:
        """Анализ структурированного теста"""
        prompt = PROMPT_TEST_SUBMIT.format(answers=json.dumps(answers, ensure_ascii=False))
        
        try:
            model = self._get_model()
            response = await asyncio.to_thread(
                model.generate_content,
                prompt,
                generation_config={"temperature": 0.3, "response_mime_type": "application/json"}
            )
            raw_text = self._response_text(response)
            
            # Проверяем, что ответ от Gemini не пустой
            if not raw_text or not raw_text.strip():
                logger.error(f"Gemini returned empty response for career test")
                raise ValueError("Gemini API returned empty response")
            
            # Извлекаем JSON
            extracted = self._extract_json_text(raw_text)
            if not extracted or not extracted.strip():
                logger.error(f"Failed to extract JSON from Gemini response: {raw_text}")
                raise ValueError("Failed to extract JSON from response")
            
            # Парсим и валидируем
            logger.debug(f"Extracted JSON: {extracted[:200]}")
            result = CareerTestResult.model_validate_json(extracted)
            logger.info(f"Career test analysis successful: {len(result.directions)} directions returned")
            return result
            
        except json.JSONDecodeError as e:
            logger.error(f"JSON decode error for career test: {str(e)}")
            raise ValueError(f"Invalid JSON from AI service: {str(e)}")
        except Exception as e:
            logger.error(f"Career Test AI Error: {type(e).__name__}: {str(e)}", exc_info=True)
            raise

    async def analyze_career_text(self, text: str) -> CareerTextResult:
        """Анализ свободного текста о себе"""
        prompt = PROMPT_TEXT_ANALYZE.format(text=text)
        
        try:
            model = self._get_model()
            response = await asyncio.to_thread(
                model.generate_content,
                prompt,
                generation_config={"temperature": 0.3, "response_mime_type": "application/json"}
            )
            raw_text = self._response_text(response)
            return CareerTextResult.model_validate_json(self._extract_json_text(raw_text))
        except Exception as e:
            logger.error(f"Career Text AI Error: {str(e)}")
            raise

    async def generate_motivation(self, language: str, selected_direction: str, career_reasoning: str, personal_story: str, long_term_goal: str) -> MotivationDraft:
        """Генерация мотивационного письма"""
        prompt = PROMPT_MOTIVATION_GENERATE.format(
            language=language,
            selected_direction=selected_direction,
            career_reasoning=career_reasoning,
            personal_story=personal_story,
            long_term_goal=long_term_goal
        )
        
        try:
            model = self._get_model()
            response = await asyncio.to_thread(
                model.generate_content,
                prompt,
                generation_config={"temperature": 0.7} # Тут JSON не нужен, нужен текст
            )
            text = self._response_text(response)
            words = len(text.split())
            return MotivationDraft(draft_text=text, word_count=words)
        except Exception as e:
            logger.error(f"Motivation generation AI Error: {str(e)}")
            raise

    async def manager_assist(
        self,
        query: str,
        engine: AsyncEngine,
        history: list[dict] | None = None,
    ) -> tuple[ManagerAssistTurn, str | None, str | None]:
        """
        Free-form NL → SQL → execute → summary. Возвращает (turn, generated_sql, rejected_reason).
        history — список предыдущих сообщений [{role, content}], нужен для follow-up'ов.
        Сам ничего не пишет в БД — это делает ChatService.
        """
        history = history or []

        # --- Шаг 1: LLM пишет SQL ---
        try:
            model = self._get_model()
            response = await asyncio.to_thread(
                model.generate_content,
                build_sql_prompt(query, history),
                generation_config={
                    "temperature": 0.0,
                    "candidate_count": 1,
                    "max_output_tokens": 1024,
                    "response_mime_type": "application/json",
                },
            )
            raw = self._extract_json_text(self._response_text(response) or "")
            decision = json.loads(raw) if raw else {}
        except Exception as e:
            logger.error(f"Manager Assist NL→SQL error: {e}")
            return (
                ManagerAssistTurn(
                    answer="Не удалось обработать запрос. Попробуйте переформулировать или сообщите администратору.",
                    confidence="LOW",
                ),
                None,
                f"llm_error: {e}",
            )

        if decision.get("decision") == "refuse":
            reason = decision.get("reason") or "Запрос вне моих возможностей."
            return (
                ManagerAssistTurn(answer=build_refusal_answer(reason), confidence="LOW"),
                None,
                f"refused: {reason}",
            )

        raw_sql = (decision.get("sql") or "").strip()
        if not raw_sql:
            return (
                ManagerAssistTurn(
                    answer=build_refusal_answer("Я не смог построить запрос."),
                    confidence="LOW",
                ),
                None,
                "no_sql",
            )

        # --- Шаг 2: валидация SQL ---
        try:
            validated: ValidatedSql = validate_sql(raw_sql)
        except UnsafeSqlError as e:
            logger.warning(f"Manager Assist unsafe SQL: {e}\nSQL: {raw_sql}")
            return (
                ManagerAssistTurn(
                    answer=build_refusal_answer(
                        "Запрос не прошёл проверку безопасности — попробуйте сформулировать иначе."
                    ),
                    sql_used=raw_sql,
                    confidence="LOW",
                ),
                raw_sql,
                f"unsafe_sql: {e}",
            )

        # --- Шаг 3: выполнение (на отдельном соединении, чтобы read-only флаг
        # не зацепил транзакцию ChatService с INSERT'ами в чат/audit) ---
        try:
            rows = await execute_safe_sql(engine, validated)
        except Exception as e:
            logger.error(f"Manager Assist SQL exec error: {e}")
            return (
                ManagerAssistTurn(
                    answer="Произошла ошибка при выполнении запроса к базе. Сообщите администратору.",
                    sql_used=validated.sql,
                    confidence="LOW",
                ),
                validated.sql,
                f"exec_error: {e}",
            )

        applications = self._extract_application_refs(rows)

        # --- Шаг 4: summary LLM ---
        try:
            summary_response = await asyncio.to_thread(
                model.generate_content,
                build_summary_prompt(query, validated.sql, rows, history),
                generation_config={
                    "temperature": 0.3,
                    "candidate_count": 1,
                    "max_output_tokens": 600,
                },
            )
            answer = (self._response_text(summary_response) or "").strip()
            if not answer:
                answer = self._fallback_summary(rows)
        except Exception as e:
            logger.warning(f"Manager Assist summary failed, using fallback: {e}")
            answer = self._fallback_summary(rows)

        confidence = "HIGH" if rows else "MEDIUM"
        return (
            ManagerAssistTurn(
                answer=answer,
                applications=applications,
                raw_rows=rows,
                sql_used=validated.sql,
                confidence=confidence,
            ),
            validated.sql,
            None,
        )

    @staticmethod
    def _extract_application_refs(rows: list[dict]) -> list[ApplicationRef]:
        """
        Если SQL вернул колонки уровня заявки — собираем кликабельные карточки.
        Для агрегатов (group by region) application_id отсутствует — отдадим пусто,
        а UI покажет таблицу из raw_rows.
        """
        refs: list[ApplicationRef] = []
        for row in rows:
            if "application_id" not in row or row.get("application_id") is None:
                continue
            try:
                refs.append(
                    ApplicationRef(
                        application_id=row.get("application_id"),
                        applicant_name=row.get("applicant_name"),
                        region=row.get("region"),
                        status=row.get("status"),
                        program_name=row.get("program_name"),
                        ai_score=row.get("ai_score"),
                        reviewer_total_score=row.get("reviewer_total_score"),
                        recommendation=row.get("recommendation"),
                    )
                )
            except Exception:
                # Если строка по структуре не похожа — просто скипаем, raw_rows достаточно.
                continue
        return refs

    @staticmethod
    def _fallback_summary(rows: list[dict]) -> str:
        if not rows:
            return "По вашему запросу заявок не найдено."
        head = rows[:5]
        bullets = []
        for r in head:
            name = r.get("applicant_name") or r.get("region") or r.get("status") or "—"
            extras = []
            for key in ("region", "status", "ai_score", "reviewer_total_score", "ent_score", "gpa", "recommendation"):
                if key in r and r[key] is not None and key != "applicant_name":
                    extras.append(f"{key}: {r[key]}")
            bullets.append(" — ".join([str(name)] + extras[:3]))
        more = f"\n…ещё {len(rows) - len(head)} результатов." if len(rows) > len(head) else ""
        return f"Найдено: {len(rows)}.\n" + "\n".join(f"• {b}" for b in bullets) + more

    async def faq_chat(self, history: list[dict], new_message: str) -> FaqChatResponse:
        """
        FAQ-чат для кандидата на основе локальной KB.
        Stuffed-context: полная KB кладётся в system prompt.
        Ответ — JSON с reply, sources, in_scope.
        """
        prompt = build_faq_prompt(history, new_message)
        try:
            model = self._get_model()
            response = await asyncio.to_thread(
                model.generate_content,
                prompt,
                generation_config={
                    "temperature": 0.2,
                    "candidate_count": 1,
                    "max_output_tokens": 1024,
                    "response_mime_type": "application/json",
                },
            )
            raw_text = self._response_text(response)
            if not raw_text:
                raise RuntimeError("Gemini returned an empty response for FAQ chat")
            payload = json.loads(self._extract_json_text(raw_text))
            return FaqChatResponse.model_validate(payload)
        except Exception as e:
            logger.error(f"FAQ Chat AI Error: {str(e)}")
            raise

    @staticmethod
    def _normalize_chat_history(history: list[dict]) -> list[dict]:
        """
        Приводит историю из любого формата (frontend {role,content} или Gemini {role,parts})
        к формату Gemini: role ∈ {"user","model"}, parts=[str].
        Gemini не принимает role="assistant" — это и роняло чат после второго сообщения.
        """
        normalized: list[dict] = []
        for msg in history or []:
            raw_role = (msg.get("role") or "user").lower()
            role = "model" if raw_role in ("assistant", "model", "ai", "bot") else "user"

            if "parts" in msg and msg["parts"]:
                parts = [str(p) for p in msg["parts"] if p is not None]
            else:
                content = msg.get("content") or msg.get("text") or ""
                parts = [str(content)] if content else []

            if not parts:
                continue
            normalized.append({"role": role, "parts": parts})
        return normalized

    async def chat_message(self, history: list[dict], new_message: str) -> str:
        """Чат с коучем. history принимается либо в формате Gemini ({role,parts}),
        либо в формате фронта ({role: 'user'|'assistant', content}) — нормализуем."""
        try:
            model = self._get_model()
            gemini_history = self._normalize_chat_history(history)
            chat = model.start_chat(history=gemini_history)

            # Системный промпт подмешиваем только в первое сообщение диалога.
            prefix = ""
            if not gemini_history:
                prefix = f"SYSTEM INSTRUCTION: {PROMPT_CHAT_SYSTEM}\n\nUSER MESSAGE: "

            response = await asyncio.to_thread(
                chat.send_message,
                f"{prefix}{new_message}",
                generation_config={"temperature": 0.6}
            )
            return self._response_text(response)
        except Exception as e:
            logger.error(f"Chat AI Error: {str(e)}")
            raise
