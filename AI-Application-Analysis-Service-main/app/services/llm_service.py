import asyncio
import json
import logging

import google.generativeai as genai

from app.core.config import settings
from app.schemas.analysis import AIAnalysisLLMOutput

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
        self._model = genai.GenerativeModel("gemini-1.5-flash")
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

        candidates = getattr(response, "candidates", []) or []
        parts = []
        for candidate in candidates:
            content = getattr(candidate, "content", None)
            for part in getattr(content, "parts", []) or []:
                part_text = getattr(part, "text", None)
                if part_text:
                    parts.append(part_text)
        return "\n".join(parts).strip()

    async def analyze_application(self, essay_text: str, motivation_text: str) -> AIAnalysisLLMOutput:
        """
        Анализирует документы студента и возвращает структурированный JSON
        """
        prompt = (
            "You are an AI assistant helping a human reviewer evaluate educational grant applications in Kazakhstan. "
            "Your role is STRICTLY ADVISORY. You do not make final decisions or calculate scores. "
            "Extract factual information, summarize the text objectively, and highlight potential missing info or inconsistencies. "
            "Never express opinions on whether the applicant deserves the grant.\n\n"
            "Analyze the following application materials and return ONLY valid JSON with this exact structure:\n"
            "{{\n"
            '  "summary": "string",\n'
            '  "extracted_achievements": ["string"],\n'
            '  "stated_goals": "string",\n'
            '  "missing_information_flags": ["string"],\n'
            '  "consistency_warnings": ["string"],\n'
            '  "reviewer_support_notes": "string"\n'
            "}}\n\n"
            "Please analyze the following application materials.\n\n"
            "=== ESSAY ===\n{essay}\n\n"
            "=== MOTIVATION LETTER ===\n{motivation}\n\n"
            "Return JSON only, with no markdown, code fences, or extra commentary."
        ).format(essay=essay_text, motivation=motivation_text)

        try:
            model = self._get_model()
            response = await asyncio.to_thread(
                model.generate_content,
                prompt,
                generation_config={
                    "temperature": 0.2,
                    "candidate_count": 1,
                    "max_output_tokens": 2048,
                },
            )
            raw_text = self._response_text(response)
            if not raw_text:
                raise RuntimeError("Gemini returned an empty response")

            payload = json.loads(self._extract_json_text(raw_text))
            return AIAnalysisLLMOutput.model_validate(payload)
        except Exception as e:
            logger.error(f"Error during LLM analysis: {str(e)}")
            raise
