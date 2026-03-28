# app/schemas/analysis.py
from pydantic import BaseModel, Field, ConfigDict
from typing import List
from datetime import datetime
from uuid import UUID

# 1. Схема для структурированного вывода Gemini
class AIAnalysisLLMOutput(BaseModel):
    summary: str = Field(description="A concise abstractive summary of the essay and motivation letter (maximum 150 words).")
    extracted_achievements: List[str] = Field(description="A structured list of academic, extracurricular, and professional achievements explicitly stated in the application materials.")
    stated_goals: str = Field(description="The applicant's declared academic and professional objectives as extracted from the motivation letter.")
    missing_information_flags: List[str] = Field(description="A list of information fields expected by the programme criteria that are absent or insufficiently addressed.")
    consistency_warnings: List[str] = Field(description="Observations about apparent inconsistencies between different sections of the application.")
    reviewer_support_notes: str = Field(description="Free-form observations that may assist the reviewer's assessment, explicitly labelled as AI-generated and advisory.")

# 2. Схема ответа для основного Java-сервиса (API Response)
class AIAnalysisResponse(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    application_id: UUID
    analysis_data: AIAnalysisLLMOutput | None = None
    model_version: str
    generated_at: datetime
    status: str
