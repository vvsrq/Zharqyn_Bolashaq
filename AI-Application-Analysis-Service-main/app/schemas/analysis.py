# app/schemas/analysis.py
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Literal
from datetime import datetime
from uuid import UUID

class PerCriterionScores(BaseModel):
    ENT_SCORE: int = Field(ge=0, le=25, description="ENT score assessment (0-25)")
    GPA: int = Field(ge=0, le=15, description="GPA assessment (0-15)")
    ACHIEVEMENTS: int = Field(ge=0, le=20, description="Achievements assessment (0-20)")
    MOTIVATION: int = Field(ge=0, le=25, description="Motivation letter assessment (0-25)")
    SOCIAL_STATUS: int = Field(ge=0, le=15, description="Social status assessment (0-15)")

class PerCriterionReasoning(BaseModel):
    ENT_SCORE: str = Field(description="One sentence reasoning for ENT score")
    GPA: str = Field(description="One sentence reasoning for GPA score")
    ACHIEVEMENTS: str = Field(description="One sentence reasoning for achievements score")
    MOTIVATION: str = Field(description="One sentence reasoning for motivation score")
    SOCIAL_STATUS: str = Field(description="One sentence reasoning for social status")

# 1. Схема для структурированного вывода Gemini
class AIAnalysisLLMOutput(BaseModel):
    summary: str = Field(description="A concise abstractive summary of the essay and motivation letter (maximum 150 words).")
    extracted_achievements: List[str] = Field(description="A structured list of academic, extracurricular, and professional achievements.")
    stated_goals: str = Field(description="The applicant's declared academic and professional objectives.")
    missing_information_flags: List[str] = Field(description="A list of information fields expected by the programme criteria that are absent.")
    consistency_warnings: List[str] = Field(description="Observations about apparent inconsistencies between different sections.")
    reviewer_support_notes: str = Field(description="Free-form observations that may assist the reviewer's assessment.")
    
    # Новые поля для скоринга
    score: int = Field(description="Total calculated AI score (0-100)")
    tier: Literal["STRONG", "MEDIUM", "WEAK"] | None = Field(default=None, description="Calculated in Python based on score")
    per_criterion_scores: PerCriterionScores
    per_criterion_reasoning: PerCriterionReasoning

# 2. Схема ответа для основного Java-сервиса (API Response)
class AIAnalysisResponse(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    application_id: UUID
    analysis_data: AIAnalysisLLMOutput | None = None
    model_version: str
    generated_at: datetime
    status: str