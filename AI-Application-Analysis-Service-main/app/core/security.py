# app/core/security.py
"""
Shared-secret аутентификация для внутренних запросов между Java gateway/backend
и Python AI-сервисом. Цель — закрыть прямой доступ к /admin/ai/** в обход gateway.
"""
import logging
import secrets

from fastapi import Header, HTTPException, status

from app.core.config import settings

logger = logging.getLogger(__name__)

_INTERNAL_SECRET_HEADER = "X-Internal-Secret"
_DEV_WARNING_EMITTED = False


async def require_internal_secret(
    x_internal_secret: str | None = Header(default=None, alias=_INTERNAL_SECRET_HEADER),
) -> None:
    """
    Dependency: запрос валиден только если в заголовке X-Internal-Secret лежит
    тот же секрет, что в APP_INTERNAL_SECRET. Если секрет на сервере не задан —
    пропускаем (dev-режим), но логируем предупреждение один раз.
    """
    expected = settings.APP_INTERNAL_SECRET

    if not expected:
        global _DEV_WARNING_EMITTED
        if not _DEV_WARNING_EMITTED:
            logger.warning(
                "APP_INTERNAL_SECRET is not configured — admin AI endpoints are "
                "UNPROTECTED. Set the env var in production."
            )
            _DEV_WARNING_EMITTED = True
        return

    if not x_internal_secret or not secrets.compare_digest(x_internal_secret, expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="invalid or missing internal secret",
        )
