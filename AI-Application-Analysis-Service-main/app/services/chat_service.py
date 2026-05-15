"""
Persistence для чата AI-помощника менеджера.
Каждый turn = (user_msg, assistant_msg) + строка в audit-логе.
"""
from __future__ import annotations

import logging
from typing import Any
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import engine as db_engine
from app.models.chat import (
    ManagerAssistAudit,
    ManagerChatConversation,
    ManagerChatMessage,
)
from app.schemas.admin import (
    ApplicationRef,
    ChatDetailDto,
    ChatMessageDto,
    ChatSummaryDto,
    ManagerAssistResponse,
    ManagerAssistTurn,
)
from app.services.llm_service import AIService

logger = logging.getLogger(__name__)


class ChatNotFoundError(LookupError):
    pass


class ChatService:
    def __init__(self, ai_service: AIService):
        self._ai = ai_service

    async def list_conversations(
        self, db: AsyncSession, user_id: UUID
    ) -> list[ChatSummaryDto]:
        msg_count_subq = (
            select(
                ManagerChatMessage.conversation_id.label("cid"),
                func.count(ManagerChatMessage.id).label("cnt"),
            )
            .group_by(ManagerChatMessage.conversation_id)
            .subquery()
        )
        stmt = (
            select(
                ManagerChatConversation,
                func.coalesce(msg_count_subq.c.cnt, 0).label("cnt"),
            )
            .outerjoin(msg_count_subq, msg_count_subq.c.cid == ManagerChatConversation.id)
            .where(ManagerChatConversation.user_id == user_id)
            .order_by(ManagerChatConversation.updated_at.desc())
        )
        rows = (await db.execute(stmt)).all()
        return [
            ChatSummaryDto(
                id=conv.id,
                title=conv.title,
                created_at=conv.created_at,
                updated_at=conv.updated_at,
                message_count=int(cnt or 0),
            )
            for conv, cnt in rows
        ]

    async def get_conversation(
        self, db: AsyncSession, user_id: UUID, conversation_id: UUID
    ) -> ChatDetailDto:
        conv = await self._load_conversation(db, user_id, conversation_id)
        await db.refresh(conv, attribute_names=["messages"])
        messages = [self._message_to_dto(m) for m in conv.messages]
        return ChatDetailDto(
            id=conv.id,
            title=conv.title,
            created_at=conv.created_at,
            updated_at=conv.updated_at,
            messages=messages,
        )

    async def delete_conversation(
        self, db: AsyncSession, user_id: UUID, conversation_id: UUID
    ) -> None:
        conv = await self._load_conversation(db, user_id, conversation_id)
        await db.delete(conv)
        await db.commit()

    async def post_turn(
        self,
        db: AsyncSession,
        user_id: UUID,
        query: str,
        conversation_id: UUID | None,
    ) -> ManagerAssistResponse:
        # 1) conversation: создаём при первом turn'е, иначе подгружаем чужой чек
        if conversation_id is None:
            conv = ManagerChatConversation(
                user_id=user_id,
                title=self._title_from_query(query),
            )
            db.add(conv)
            await db.flush()
        else:
            conv = await self._load_conversation(db, user_id, conversation_id)

        # 2) сохраняем user-сообщение
        user_msg = ManagerChatMessage(
            conversation_id=conv.id,
            role="user",
            content=query,
        )
        db.add(user_msg)
        await db.flush()

        # 3) собираем историю (без только что добавленного user-msg, его передадим как query)
        history = await self._load_history(db, conv.id, exclude_message_id=user_msg.id)

        # 4) дёргаем LLM-пайплайн. SQL выполняется на отдельном соединении из engine,
        # чтобы read-only режим не зацепил транзакцию `db`, в которой мы пишем чат и audit.
        turn, generated_sql, rejected_reason = await self._ai.manager_assist(
            query=query, engine=db_engine, history=history
        )

        # 5) сохраняем assistant-сообщение
        assistant_msg = ManagerChatMessage(
            conversation_id=conv.id,
            role="assistant",
            content=turn.answer,
            sql_used=turn.sql_used,
            applications=[r.model_dump(mode="json") for r in turn.applications]
            if turn.applications
            else None,
            confidence=turn.confidence,
        )
        db.add(assistant_msg)

        # 6) audit-лог. Длинные сообщения от LLM/драйвера обрезаем — у нас audit, не trace.
        def _clip(s: str | None, n: int = 4000) -> str | None:
            if s is None:
                return None
            return s if len(s) <= n else s[: n - 1] + "…"

        db.add(
            ManagerAssistAudit(
                user_id=user_id,
                conversation_id=conv.id,
                query=_clip(query, 8000) or query,
                generated_sql=_clip(generated_sql, 8000),
                rejected_reason=_clip(rejected_reason),
                executed=generated_sql is not None and rejected_reason is None,
                row_count=len(turn.raw_rows) if turn.raw_rows else 0,
                error=_clip(rejected_reason) if rejected_reason and rejected_reason.startswith("exec_error") else None,
            )
        )

        # 7) bump updated_at у conversation (onupdate сам не сработает, если ничего не поменяли)
        conv.updated_at = assistant_msg.created_at or conv.updated_at

        await db.commit()
        await db.refresh(assistant_msg)

        return ManagerAssistResponse(
            answer=turn.answer,
            applications=turn.applications,
            raw_rows=turn.raw_rows,
            sql_used=turn.sql_used,
            confidence=turn.confidence,
            conversation_id=conv.id,
            message_id=assistant_msg.id,
            created_at=assistant_msg.created_at,
        )

    async def _load_conversation(
        self, db: AsyncSession, user_id: UUID, conversation_id: UUID
    ) -> ManagerChatConversation:
        conv = (
            await db.execute(
                select(ManagerChatConversation).where(
                    ManagerChatConversation.id == conversation_id,
                    ManagerChatConversation.user_id == user_id,
                )
            )
        ).scalar_one_or_none()
        if conv is None:
            raise ChatNotFoundError(str(conversation_id))
        return conv

    async def _load_history(
        self, db: AsyncSession, conversation_id: UUID, exclude_message_id: UUID | None = None
    ) -> list[dict[str, Any]]:
        stmt = (
            select(ManagerChatMessage)
            .where(ManagerChatMessage.conversation_id == conversation_id)
            .order_by(ManagerChatMessage.created_at.asc())
        )
        if exclude_message_id is not None:
            stmt = stmt.where(ManagerChatMessage.id != exclude_message_id)
        rows = (await db.execute(stmt)).scalars().all()
        return [{"role": m.role, "content": m.content} for m in rows]

    @staticmethod
    def _message_to_dto(m: ManagerChatMessage) -> ChatMessageDto:
        apps_payload = m.applications or []
        try:
            apps = [ApplicationRef(**item) for item in apps_payload] if apps_payload else None
        except Exception:
            apps = None
        return ChatMessageDto(
            id=m.id,
            role=m.role,  # type: ignore[arg-type]
            content=m.content,
            sql_used=m.sql_used,
            applications=apps,
            confidence=m.confidence,  # type: ignore[arg-type]
            created_at=m.created_at,
        )

    @staticmethod
    def _title_from_query(query: str, max_len: int = 60) -> str:
        clean = " ".join(query.strip().split())
        if len(clean) <= max_len:
            return clean
        return clean[: max_len - 1].rstrip() + "…"

    @staticmethod
    def _turn_for_legacy(turn: ManagerAssistTurn) -> dict:
        return {
            "answer": turn.answer,
            "applications": [r.model_dump(mode="json") for r in turn.applications],
            "sql_used": turn.sql_used,
            "confidence": turn.confidence,
        }
