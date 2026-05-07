# app/schemas/plagiarism.py
from typing import List
from uuid import UUID
from pydantic import BaseModel, Field


class PlagiarismMatch(BaseModel):
    application_id: UUID
    similarity: float = Field(ge=0.0, le=1.0)


class PlagiarismResult(BaseModel):
    matches: List[PlagiarismMatch] = Field(default_factory=list)
    threshold: float
    embedding_stored: bool = Field(
        description="True если embedding нового запроса успешно сохранён в БД."
    )
