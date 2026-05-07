# app/api/admin_routes.py
from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.rate_limit import limiter
from app.core.security import require_internal_secret
from app.schemas.admin import ManagerAssistRequest, ManagerAssistResponse
from app.services.llm_service import AIService

router = APIRouter(
    prefix="/api/v1/admin/ai",
    tags=["Admin AI"],
    dependencies=[Depends(require_internal_secret)],
)
_ai_service = AIService()


@router.post("/assist", response_model=ManagerAssistResponse)
@limiter.limit("30/minute")
async def assist(
    request: Request,
    payload: ManagerAssistRequest,
    db: AsyncSession = Depends(get_db),
):
    return await _ai_service.manager_assist(payload.query, db)
