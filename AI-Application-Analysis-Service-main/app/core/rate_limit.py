# app/core/rate_limit.py
"""
Общий Limiter для AI-эндпоинтов. Применяется через декоратор @limiter.limit
к конкретным роутам. По умолчанию ключ — IP клиента (удобно для одиночного
сервиса; за gateway'ем все запросы идут с одного IP, поэтому для прода
рекомендуется заменить key_func на user_id, прокинутый в заголовке
от gateway'я).
"""
from slowapi import Limiter
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address, default_limits=[])
