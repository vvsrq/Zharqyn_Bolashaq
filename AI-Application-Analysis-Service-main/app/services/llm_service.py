# app/services/llm_service.py
import asyncio
import json
import logging

import google.generativeai as genai

from app.core.config import settings
from sqlalchemy.ext.asyncio import AsyncSession

from app.schemas.admin import ApplicationRef, ManagerAssistResponse
from app.schemas.analysis import AIAnalysisLLMOutput
from app.schemas.career import CareerTestResult, CareerTextResult, MotivationDraft
from app.schemas.faq import FaqChatResponse
from app.services.career_prompts import (
    PROMPT_TEST_SUBMIT, PROMPT_TEXT_ANALYZE,
    PROMPT_CHAT_SYSTEM, PROMPT_MOTIVATION_GENERATE
)
from app.services.faq_prompts import build_faq_prompt
from app.services.manager_assist import (
    TEMPLATES, TemplateValidationError, execute_template,
)
from app.services.manager_prompts import (
    build_nl2sql_prompt, build_refusal_answer, build_summary_prompt,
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

    async def analyze_application(self, essay_text: str, motivation_text: str) -> AIAnalysisLLMOutput:
        """
        Анализирует документы студента, возвращает структурированный JSON со скорингом.
        Расчет `tier` и перепроверка `score` происходят на уровне Python.
        """
        prompt = (
            "You are an AI assistant helping a human reviewer evaluate educational grant applications in Kazakhstan.\n"
            "CRITICAL: This score is a starting point for the human reviewer, NOT a decision. "
            "The reviewer will set their own scores and may override yours.\n\n"
            "Evaluate the applicant based on 5 criteria:\n"
            "1. ENT_SCORE (0-25)\n"
            "2. GPA (0-15)\n"
            "3. ACHIEVEMENTS (0-20)\n"
            "4. MOTIVATION (0-25)\n"
            "5. SOCIAL_STATUS (0-15)\n\n"
            "RULES:\n"
            "- Provide `per_criterion_reasoning` with EXACTLY ONE sentence per criterion explaining the score.\n"
            "- If data is missing (e.g. empty texts), set ALL scores to 0, and explain in `reviewer_support_notes` that data is insufficient.\n\n"
            "FEW-SHOT EXAMPLES:\n"
            "Example 1 (STRONG):\n"
            "Context: Top student, GPA 4.0, ENT 135, won national Olympiad, orphan.\n"
            "Output scores: ENT_SCORE: 25, GPA: 15, ACHIEVEMENTS: 20, MOTIVATION: 20, SOCIAL_STATUS: 15. Total Score: 95.\n\n"
            "Example 2 (WEAK):\n"
            "Context: Low motivation, GPA 2.1, ENT 60, no achievements mentioned, normal social status.\n"
            "Output scores: ENT_SCORE: 10, GPA: 5, ACHIEVEMENTS: 0, MOTIVATION: 10, SOCIAL_STATUS: 0. Total Score: 25.\n\n"
            "Analyze the following application materials and return ONLY valid JSON with this exact structure:\n"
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
            "=== ESSAY / DATA ===\n{essay}\n\n"
            "=== MOTIVATION LETTER ===\n{motivation}\n"
        ).format(essay=essay_text, motivation=motivation_text)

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
            return CareerTestResult.model_validate_json(self._extract_json_text(raw_text))
        except Exception as e:
            logger.error(f"Career Test AI Error: {str(e)}")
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
        self, query: str, db: AsyncSession
    ) -> ManagerAssistResponse:
        """
        AI-помощник менеджера. Двухпроходная схема:
        1) NL2SQL: Gemini выбирает один из whitelist-шаблонов и параметры.
        2) Выполняем параметризованный SQL.
        3) Summarisation: Gemini формулирует ответ на основе строк.
        Если шаблон не выбран — возвращаем дружелюбный отказ с примерами.
        """
        # --- Шаг 1: NL2SQL ---
        try:
            model = self._get_model()
            response = await asyncio.to_thread(
                model.generate_content,
                build_nl2sql_prompt(query),
                generation_config={
                    # gemini-2.5-flash при низком лимите тратит токены
                    # на скрытое рассуждение и обрезает JSON, поэтому 1024
                    "temperature": 0.0,
                    "candidate_count": 1,
                    "max_output_tokens": 1024,
                    "response_mime_type": "application/json",
                },
            )
            raw = self._extract_json_text(self._response_text(response) or "")
            decision = json.loads(raw) if raw else {}
        except Exception as e:
            logger.error(f"Manager Assist NL2SQL error: {e}")
            return ManagerAssistResponse(
                answer="Не удалось обработать запрос. Попробуйте сформулировать иначе или обратитесь к администратору.",
                applications=[],
                sql_used=None,
                confidence="LOW",
            )

        template_name = decision.get("template")
        if not template_name or template_name not in TEMPLATES:
            reason = decision.get("reason") or "Я не смог сопоставить запрос ни с одним из доступных шаблонов."
            return ManagerAssistResponse(
                answer=build_refusal_answer(reason),
                applications=[],
                sql_used=None,
                confidence="LOW",
            )

        raw_params = decision.get("params") or {}

        # --- Шаг 2: выполняем SQL ---
        try:
            rows, audit = await execute_template(db, template_name, raw_params)
        except TemplateValidationError as e:
            logger.warning(f"Manager Assist param validation failed: {e}")
            return ManagerAssistResponse(
                answer=build_refusal_answer(
                    f"Не удалось извлечь корректные параметры из запроса ({e}). Попробуйте уточнить."
                ),
                applications=[],
                sql_used=f"template={template_name} params=INVALID({raw_params})",
                confidence="LOW",
            )
        except Exception as e:
            logger.error(f"Manager Assist SQL execution error: {e}")
            return ManagerAssistResponse(
                answer="Произошла ошибка при выполнении запроса к базе. Сообщите администратору.",
                applications=[],
                sql_used=f"template={template_name} params={raw_params}",
                confidence="LOW",
            )

        # --- Шаг 3: summarisation ---
        rows_dicts = [r.model_dump(mode="json") for r in rows]
        try:
            summary_response = await asyncio.to_thread(
                model.generate_content,
                build_summary_prompt(query, template_name, raw_params, rows_dicts),
                generation_config={
                    "temperature": 0.3,
                    "candidate_count": 1,
                    "max_output_tokens": 600,
                },
            )
            answer = self._response_text(summary_response).strip()
            if not answer:
                answer = self._fallback_summary(rows)
        except Exception as e:
            logger.warning(f"Manager Assist summarisation failed, using fallback: {e}")
            answer = self._fallback_summary(rows)

        confidence = "HIGH" if rows else "MEDIUM"
        return ManagerAssistResponse(
            answer=answer,
            applications=rows,
            sql_used=audit,
            confidence=confidence,
        )

    @staticmethod
    def _fallback_summary(rows: list[ApplicationRef]) -> str:
        if not rows:
            return "По вашему запросу заявок не найдено."
        head = rows[:5]
        bullets = []
        for r in head:
            bits = [r.applicant_name or "—"]
            if r.region:
                bits.append(f"регион: {r.region}")
            score = r.reviewer_total_score if r.reviewer_total_score is not None else r.ai_score
            if score is not None:
                bits.append(f"скор: {score}")
            if r.recommendation:
                bits.append(f"рек: {r.recommendation}")
            bullets.append(" — ".join(bits))
        more = f"\n…ещё {len(rows) - len(head)} результатов." if len(rows) > len(head) else ""
        return f"Найдено заявок: {len(rows)}.\n" + "\n".join(f"• {b}" for b in bullets) + more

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

    async def chat_message(self, history: list[dict], new_message: str) -> str:
        """Чат с коучем. history - список формата [{"role": "user"/"model", "parts": ["text"]}]"""
        try:
            model = self._get_model()
            # Начинаем чат с историей
            chat = model.start_chat(history=history)
            
            # Отправляем системный промпт неявно (в Gemini 1.5 лучше передавать system_instruction при инициализации модели, 
            # но для простоты добавим контекст, если история пуста)
            prefix = ""
            if not history:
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