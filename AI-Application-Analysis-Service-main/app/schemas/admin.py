# app/schemas/admin.py
from typing import List, Literal, Optional
from uuid import UUID
from pydantic import BaseModel, Field


class ManagerAssistRequest(BaseModel):
    query: str = Field(min_length=3, max_length=500, description="Естественно-языковой запрос менеджера")


class ApplicationRef(BaseModel):
    """
    Whitelist полей, которые можно показать менеджеру.
    PII (essay, motivation_letter, phone, address, iin, email) НИКОГДА не возвращается.
    """
    application_id: UUID
    applicant_name: str
    region: Optional[str] = None
    status: Optional[str] = None
    program_name: Optional[str] = None
    ai_score: Optional[int] = None
    reviewer_total_score: Optional[int] = None
    recommendation: Optional[str] = None


class ManagerAssistResponse(BaseModel):
    answer: str = Field(description="Человеко-читаемый ответ менеджеру на его языке")
    applications: List[ApplicationRef] = Field(default_factory=list)
    sql_used: Optional[str] = Field(
        default=None,
        description="Имя выполненного шаблона + параметры. Для audit-логов.",
    )
    confidence: Literal["HIGH", "MEDIUM", "LOW"] = Field(
        description="HIGH — шаблон выбран уверенно; MEDIUM — выбран но мало результатов; LOW — отказ или fallback",
    )
