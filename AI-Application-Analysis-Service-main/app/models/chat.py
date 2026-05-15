"""
Manager AI assistant chat persistence + audit log.
Lives in `ai_analysis` schema alongside analysis results.
"""
import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Index, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import relationship

from app.models.analysis import Base


def _utcnow():
    return datetime.now(timezone.utc)


class ManagerChatConversation(Base):
    __tablename__ = "manager_chat_conversations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), nullable=False, index=True)
    title = Column(String(200), nullable=False, default="Новый чат")
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow)
    updated_at = Column(
        DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow
    )

    messages = relationship(
        "ManagerChatMessage",
        back_populates="conversation",
        cascade="all, delete-orphan",
        order_by="ManagerChatMessage.created_at",
    )

    __table_args__ = (
        Index("ix_manager_chat_conv_user_updated", "user_id", "updated_at"),
    )


class ManagerChatMessage(Base):
    __tablename__ = "manager_chat_messages"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    conversation_id = Column(
        UUID(as_uuid=True),
        ForeignKey("ai_analysis.manager_chat_conversations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    role = Column(String(20), nullable=False)  # 'user' | 'assistant'
    content = Column(Text, nullable=False)
    sql_used = Column(Text, nullable=True)
    applications = Column(JSONB, nullable=True)
    confidence = Column(String(10), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow)

    conversation = relationship("ManagerChatConversation", back_populates="messages")


class ManagerAssistAudit(Base):
    """Каждый вызов NL2SQL — для разбора инцидентов с PII/инъекциями."""
    __tablename__ = "manager_assist_audit"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), nullable=True, index=True)
    conversation_id = Column(UUID(as_uuid=True), nullable=True, index=True)
    query = Column(Text, nullable=False)
    generated_sql = Column(Text, nullable=True)
    rejected_reason = Column(String(255), nullable=True)
    executed = Column(Boolean, nullable=False, default=False)
    row_count = Column(Integer, nullable=True)
    error = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow)
