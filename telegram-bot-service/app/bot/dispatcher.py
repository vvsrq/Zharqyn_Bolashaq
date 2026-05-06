from aiogram import Dispatcher
from aiogram.fsm.storage.memory import MemoryStorage
from app.bot.handlers import start, status, career, apply, help, fallback

from app.bot.handlers import start
from app.bot.middlewares.auth import AuthMiddleware

def setup_dispatcher() -> Dispatcher:
    dp = Dispatcher(storage=MemoryStorage())
    
    dp.message.middleware(AuthMiddleware())
    dp.callback_query.middleware(AuthMiddleware())
    
    # Подключаем роутеры
    dp.include_router(start.router)
    dp.include_router(help.router)
    dp.include_router(status.router)
    dp.include_router(career.router)
    dp.include_router(apply.router)
    
    dp.include_router(fallback.router) # всегда ласт
    
    

    return dp