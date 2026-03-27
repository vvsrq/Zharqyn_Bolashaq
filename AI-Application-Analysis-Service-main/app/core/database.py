# app/core/database.py
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from app.core.config import settings

# Создаем асинхронный движок (подключение)
engine = create_async_engine(
    settings.DATABASE_URL,
    echo=settings.DEBUG, # Будет печатать SQL-запросы в консоль, если DEBUG=True
    future=True
)

# Фабрика сессий
AsyncSessionLocal = async_sessionmaker(
    engine, class_=AsyncSession, expire_on_commit=False
)

# Зависимость для получения сессии БД (будем юзать в роутах и консьюмере)
async def get_db() -> AsyncSession:
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()