# app/services/llm_service.py
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.prompts import ChatPromptTemplate
from app.core.config import settings
from app.schemas.analysis import AIAnalysisLLMOutput
import logging

logger = logging.getLogger(__name__)

class AIService:
    def __init__(self):
        # Инициализируем модель Gemini
        # gemini-2.5-flash — идеальный выбор для быстрых задач с большим текстом
        self.llm = ChatGoogleGenerativeAI(
            model="gemini-2.5-flash",
            google_api_key=settings.GEMINI_API_KEY,
            temperature=0.2 # Низкая температура, чтобы ИИ не фантазировал, а работал по фактам
        )
        # Привязываем Pydantic схему, чтобы LLM отвечала строго в формате JSON
        self.structured_llm = self.llm.with_structured_output(AIAnalysisLLMOutput)

    async def analyze_application(self, essay_text: str, motivation_text: str) -> AIAnalysisLLMOutput:
        """
        Анализирует документы студента и возвращает структурированный JSON
        """
        # Системный промпт согласно требованиям из диплома (Advisory, Human-in-the-loop)
        system_prompt = (
            "You are an AI assistant helping a human reviewer evaluate educational grant applications in Kazakhstan. "
            "Your role is STRICTLY ADVISORY. You do not make final decisions or calculate scores. "
            "Extract factual information, summarize the text objectively, and highlight potential missing info or inconsistencies. "
            "Never express opinions on whether the applicant deserves the grant."
        )

        user_prompt = (
            "Please analyze the following application materials.\n\n"
            "=== ESSAY ===\n{essay}\n\n"
            "=== MOTIVATION LETTER ===\n{motivation}\n\n"
            "Provide the output strictly matching the requested JSON schema."
        )

        prompt_template = ChatPromptTemplate.from_messages([
            ("system", system_prompt),
            ("user", user_prompt)
        ])

        try:
            # Собираем промпт и вызываем Gemini
            chain = prompt_template | self.structured_llm
            result = await chain.ainvoke({
                "essay": essay_text,
                "motivation": motivation_text
            })
            return result
        except Exception as e:
            logger.error(f"Error during LLM analysis: {str(e)}")
            raise e