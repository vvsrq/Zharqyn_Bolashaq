# app/api/admin_routes.py
import logging
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.rate_limit import limiter
from app.core.security import require_internal_secret
from app.schemas.admin import (
    ChatDetailDto,
    ChatSummaryDto,
    ManagerAssistRequest,
    ManagerAssistResponse,
)
from app.services.chat_service import ChatNotFoundError, ChatService
from app.services.llm_service import AIService

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/v1/admin/ai",
    tags=["Admin AI"],
    dependencies=[Depends(require_internal_secret)],
)
_ai_service = AIService()
_chat_service = ChatService(_ai_service)


def _require_user_id(x_user_id: str | None = Header(default=None, alias="X-User-Id")) -> UUID:
    """Gateway проставляет X-User-Id для всех secured-роутов. Без него работать не дадим."""
    if not x_user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="missing X-User-Id")
    try:
        return UUID(x_user_id)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="invalid X-User-Id")


@router.post("/chat", response_model=ManagerAssistResponse)
@limiter.limit("30/minute")
async def post_chat_turn(
    request: Request,
    payload: ManagerAssistRequest,
    db: AsyncSession = Depends(get_db),
    user_id: UUID = Depends(_require_user_id),
):
    """Отправить сообщение в чат. Если conversation_id не задан — создаётся новый."""
    try:
        return await _chat_service.post_turn(
            db=db,
            user_id=user_id,
            query=payload.query,
            conversation_id=payload.conversation_id,
        )
    except ChatNotFoundError:
        raise HTTPException(status_code=404, detail="conversation not found")


@router.get("/chats", response_model=list[ChatSummaryDto])
async def list_chats(
    db: AsyncSession = Depends(get_db),
    user_id: UUID = Depends(_require_user_id),
):
    return await _chat_service.list_conversations(db, user_id)


@router.get("/chats/{conversation_id}", response_model=ChatDetailDto)
async def get_chat(
    conversation_id: UUID,
    db: AsyncSession = Depends(get_db),
    user_id: UUID = Depends(_require_user_id),
):
    try:
        return await _chat_service.get_conversation(db, user_id, conversation_id)
    except ChatNotFoundError:
        raise HTTPException(status_code=404, detail="conversation not found")


@router.delete("/chats/{conversation_id}", status_code=204)
async def delete_chat(
    conversation_id: UUID,
    db: AsyncSession = Depends(get_db),
    user_id: UUID = Depends(_require_user_id),
):
    try:
        await _chat_service.delete_conversation(db, user_id, conversation_id)
    except ChatNotFoundError:
        raise HTTPException(status_code=404, detail="conversation not found")


# Backwards-compat: фронт ходит на /admin/ai/assist. Оставляем как stateless-турн без чата.
@router.post("/assist", response_model=ManagerAssistResponse)
@limiter.limit("30/minute")
async def assist_legacy(
    request: Request,
    payload: ManagerAssistRequest,
    db: AsyncSession = Depends(get_db),
    user_id: UUID = Depends(_require_user_id),
):
    return await _chat_service.post_turn(
        db=db,
        user_id=user_id,
        query=payload.query,
        conversation_id=payload.conversation_id,
    )
