# app/schemas/faq.py
from pydantic import BaseModel, Field
from typing import List, Dict, Any


class FaqChatRequest(BaseModel):
    history: List[Dict[str, Any]] = Field(
        default_factory=list,
        description="История диалога в формате Gemini: [{'role': 'user'/'model', 'parts': ['text']}]",
    )
    new_message: str = Field(min_length=1, max_length=1000)


class FaqChatResponse(BaseModel):
    reply: str = Field(description="Ответ ассистента на языке пользователя")
    sources: List[str] = Field(
        default_factory=list,
        description="Заголовки разделов KB, на которые опирается ответ. Пусто, если ответ — отказ.",
    )
    in_scope: bool = Field(
        description="True, если вопрос покрыт KB. False — если отказ и предложение обратиться к менеджеру."
    )
