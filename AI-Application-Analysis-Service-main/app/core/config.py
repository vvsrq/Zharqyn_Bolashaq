# app/core/config.py
from typing import Optional
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "Zharqyn Bolashaq AI Service"
    DEBUG: bool = True

    DATABASE_URL: str
    RABBITMQ_URL: str
    GEMINI_API_KEY: Optional[str] = None
    # Free tier: gemini-2.5-flash = 20 req/day, gemini-2.0-flash / gemini-1.5-flash = 1500 req/day.
    # Не трогаем по умолчанию — кто хочет качество 2.5, держит её; кто упёрся в квоту,
    # ставит в .env: GEMINI_MODEL=gemini-2.0-flash.
    GEMINI_MODEL: str = "gemini-3-flash-preview"

    # Shared-secret для запросов от Java gateway/admin-service.
    # Проверяется в /api/v1/admin/ai/**. Если не задан — middleware
    # пропустит запросы (только для локальной разработки).
    APP_INTERNAL_SECRET: Optional[str] = None

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")


settings = Settings()
