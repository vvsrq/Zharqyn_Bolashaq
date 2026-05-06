# app/schemas/career.py
from pydantic import BaseModel, Field
from typing import List

class DirectionDetail(BaseModel):
    code: str = Field(description="Canonical direction code: IT, ENGINEERING, MEDICINE, BIOLOGY, ECONOMICS, BUSINESS, HUMANITIES, ART, SOCIAL_SCIENCES, EDUCATION")
    label: str = Field(description="Человекочитаемое название направления на языке пользователя")
    match_percent: int = Field(ge=0, le=100, description="Оценка совпадения от 0 до 100")
    reasoning: str = Field(description="ОДНО предложение, почему это подходит, обращаясь к юзеру на 'вы'")

class CareerTestResult(BaseModel):
    directions: List[DirectionDetail] = Field(description="Топ 3 подходящих направления", max_length=3)
    summary_for_user: str = Field(description="2-3 предложения суммарно о профиле пользователя")
    warnings: List[str] = Field(default=[], description="Предупреждения, например о противоречивых интересах")

class CareerTextResult(CareerTestResult):
    extracted_interests: List[str] = Field(default=[], description="Список того, что AI понял об интересах пользователя")
    clarifying_questions: List[str] = Field(default=[], description="2-3 вопроса, если текст < 30 символов или противоречивый")

class MotivationDraft(BaseModel):
    draft_text: str = Field(description="Сгенерированный черновик мотивационного письма")
    word_count: int = Field(description="Количество слов в черновике")