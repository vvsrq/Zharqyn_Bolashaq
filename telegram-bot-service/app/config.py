from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field

class Settings(BaseSettings):
    # Telegram
    TG_BOT_TOKEN: str
    
    # HTTP Services
    BACKEND_BASE_URL: str = "http://gateway-ms:8080"
    # Прямой URL до application-service для service-to-service вызовов
    # (например /api/v1/internal/applications/{id}/owner). НЕ ходим через
    # gateway — internal endpoints не должны быть на публичной поверхности.
    APPLICATION_SERVICE_URL: str = "http://application-service:8084"
    AI_SERVICE_BASE_URL: str = "http://ai-analysis-service:8000"
    APP_INTERNAL_SECRET: str
    
    # Kafka
    KAFKA_BOOTSTRAP_SERVERS: str = "kafka:9092"
    KAFKA_EVENTS_TOPIC: str = "application.events"
    KAFKA_CONSUMER_GROUP: str = "telegram-notifier"
    
    # Redis
    REDIS_URL: str = "redis://redis:6379/2"
    LINK_TOKEN_TTL_SEC: int = 3600

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    BASE_URL: str = "https://bolashaq.sdn-solutions.com"
settings = Settings()