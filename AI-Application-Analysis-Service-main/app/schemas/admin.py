# app/schemas/admin.py
from datetime import datetime
from typing import Any, List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


Confidence = Literal["HIGH", "MEDIUM", "LOW"]


class ManagerAssistRequest(BaseModel):
    query: str = Field(min_length=1, max_length=1000, description="NL-запрос менеджера")
    conversation_id: Optional[UUID] = Field(
        default=None,
        description="Если задан — продолжаем существующий чат, иначе создаём новый.",
    )


class ApplicationRef(BaseModel):
    """
    Whitelist полей для UI-кликабельной карточки (id + имя + базовые скоры).
    Для произвольных запросов ('group by region') используем raw_rows.
    """
    application_id: Optional[UUID] = None
    applicant_name: Optional[str] = None
    region: Optional[str] = None
    status: Optional[str] = None
    program_name: Optional[str] = None
    ai_score: Optional[int] = None
    reviewer_total_score: Optional[int] = None
    recommendation: Optional[str] = None


class ManagerAssistTurn(BaseModel):
    """Один turn чата — ответ ассистента + сырьё для UI."""
    answer: str
    applications: List[ApplicationRef] = Field(default_factory=list)
    raw_rows: List[dict[str, Any]] = Field(default_factory=list)
    sql_used: Optional[str] = None
    confidence: Confidence = "LOW"


class ManagerAssistResponse(ManagerAssistTurn):
    """Ответ POST /admin/ai/chat — добавляет id чата + id ассистент-сообщения."""
    conversation_id: UUID
    message_id: UUID
    created_at: datetime


class ChatMessageDto(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    role: Literal["user", "assistant"]
    content: str
    sql_used: Optional[str] = None
    applications: Optional[List[ApplicationRef]] = None
    confidence: Optional[Confidence] = None
    created_at: datetime


class ChatSummaryDto(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    created_at: datetime
    updated_at: datetime
    message_count: int = 0


class ChatDetailDto(BaseModel):
    id: UUID
    title: str
    created_at: datetime
    updated_at: datetime
    messages: List[ChatMessageDto] = Field(default_factory=list)
