from aiogram import Dispatcher
from aiogram.fsm.storage.redis import RedisStorage
from app.bot.handlers import start, status, career, apply, help, fallback, lang
from app.bot.middlewares.auth import AuthMiddleware
from app.config import settings


def setup_dispatcher() -> Dispatcher:
    storage = RedisStorage.from_url(settings.REDIS_URL)
    dp = Dispatcher(storage=storage)

    dp.message.middleware(AuthMiddleware())
    dp.callback_query.middleware(AuthMiddleware())

    # Роутеры (lang — до career/apply, чтобы перехватывать lang_* callbacks)
    dp.include_router(start.router)
    dp.include_router(lang.router)
    dp.include_router(help.router)
    dp.include_router(status.router)
    dp.include_router(career.router)
    dp.include_router(apply.router)
    dp.include_router(fallback.router)  # всегда последний

    return dp