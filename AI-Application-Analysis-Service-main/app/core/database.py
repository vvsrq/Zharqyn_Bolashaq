# app/core/database.py
from uuid import uuid4

from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.core.config import settings


def _is_pgbouncer_url(database_url: str) -> bool:
    lowered = database_url.lower()
    return "pooler." in lowered or ":6543/" in lowered or "pgbouncer" in lowered


database_url = make_url(settings.DATABASE_URL)
connect_args = {}
engine_kwargs = {
    "echo": settings.DEBUG,
    "future": True,
}

if database_url.drivername == "postgresql+asyncpg":
    # PgBouncer transaction pooling does not handle asyncpg prepared statement
    # reuse. Disable both asyncpg and SQLAlchemy statement caches for safety.
    connect_args["statement_cache_size"] = 0
    database_url = database_url.update_query_dict(
        {"prepared_statement_cache_size": "0"}
    )

if _is_pgbouncer_url(str(database_url)):
    engine_kwargs["poolclass"] = NullPool
    engine_kwargs["pool_pre_ping"] = True
    connect_args["prepared_statement_name_func"] = lambda: f"__asyncpg_{uuid4()}__"

# Создаем асинхронный движок (подключение)
engine = create_async_engine(
    database_url,
    connect_args=connect_args,
    **engine_kwargs,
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
