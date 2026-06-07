# app/api/routes.py
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from typing import List, Dict, Any

from app.core.rate_limit import limiter
from app.services.llm_service import AIService
from app.schemas.career import CareerTestResult, CareerTextResult, MotivationDraft
from app.schemas.faq import FaqChatRequest, FaqChatResponse

router = APIRouter(prefix="/api/v1/career/ai", tags=["Career AI"])
ai_service = AIService()

# Схемы запросов (Input)
class TestSubmitRequest(BaseModel):
    answers: Dict[str, Any]
    language: str = "ru"

class TextAnalyzeRequest(BaseModel):
    text: str

class MotivationRequest(BaseModel):
    language: str
    selected_direction: str
    career_reasoning: str = ""
    personal_story: str
    long_term_goal: str

class ChatRequest(BaseModel):
    history: List[Dict[str, Any]] = [] # формат Gemini: [{"role": "user", "parts": ["..."]}]
    new_message: str

# Эндпоинты
@router.post("/test/submit", response_model=CareerTestResult)
async def submit_test(payload: TestSubmitRequest):
    return await ai_service.analyze_career_test(payload.answers, payload.language)

@router.post("/text/analyze", response_model=CareerTextResult)
async def analyze_text(payload: TextAnalyzeRequest):
    if len(payload.text) < 30:
        # Быстрый возврат без LLM, если текст слишком короткий
        return CareerTextResult(
            directions=[],
            summary_for_user="",
            warnings=[],
            extracted_interests=[],
            clarifying_questions=["Ваш текст слишком короткий. Расскажите подробнее о своих увлечениях и любимых предметах."]
        )
    return await ai_service.analyze_career_text(payload.text)

@router.post("/motivation/generate", response_model=MotivationDraft)
async def generate_motivation(payload: MotivationRequest):
    return await ai_service.generate_motivation(
        language=payload.language,
        selected_direction=payload.selected_direction,
        career_reasoning=payload.career_reasoning,
        personal_story=payload.personal_story,
        long_term_goal=payload.long_term_goal
    )

@router.post("/chat/message")
async def send_chat_message(payload: ChatRequest):
    reply = await ai_service.chat_message(payload.history, payload.new_message)
    return {"reply": reply}

@router.post("/faq/chat", response_model=FaqChatResponse)
@limiter.limit("30/minute")
async def faq_chat(request: Request, payload: FaqChatRequest):
    return await ai_service.faq_chat(payload.history, payload.new_message)