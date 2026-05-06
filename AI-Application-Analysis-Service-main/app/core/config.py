# app/core/config.py
from typing import Optional
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "Zharqyn Bolashaq AI Service"
    DEBUG: bool = True

    DATABASE_URL: str
    RABBITMQ_URL: str
    GEMINI_API_KEY: Optional[str] = None

    # Shared-secret для запросов от Java gateway/admin-service.
    # Проверяется в /api/v1/admin/ai/**. Если не задан — middleware
    # пропустит запросы (только для локальной разработки).
    APP_INTERNAL_SECRET: Optional[str] = None

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")


settings = Settings()
