# app/models/analysis.py
import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, Float, MetaData
from sqlalchemy.dialects.postgresql import ARRAY, UUID, JSONB
from sqlalchemy.orm import declarative_base

# Создаем отдельную схему ai_analysis, как сказано в Главе 6.3
metadata = MetaData(schema="ai_analysis")
Base = declarative_base(metadata=metadata)


class AIAnalysisRecord(Base):
    __tablename__ = "analysis_results"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    # Ключ заявки, приходящий из Java-микросервиса
    application_id = Column(UUID(as_uuid=True), unique=True, index=True, nullable=False)

    # Храним весь ответ ИИ в формате JSONB
    structured_output = Column(JSONB, nullable=True)

    model_version = Column(String, nullable=False)

    # Время создания
    generated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    # Статус обработки (SUCCESS или FAILED, согласно Главе 6.6)
    status = Column(String, nullable=False, default="PROCESSING")


class MotivationEmbedding(Base):
    """
    Векторное представление мотивационного письма для проверки на уникальность.
    Хранится как FLOAT8[] (pgvector в Supabase pooler не гарантирован — fallback
    из ТЗ C.1). Cosine similarity считается в Python (numpy).
    """
    __tablename__ = "motivation_embeddings"

    application_id = Column(UUID(as_uuid=True), primary_key=True)
    embedding = Column(ARRAY(Float, dimensions=1), nullable=False)
    # sha256 от очищенного motivation_text — идемпотентность.
    text_hash = Column(String(64), nullable=False, index=True)
    model_version = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))