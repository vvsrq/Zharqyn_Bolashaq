# app/core/logger.py
import logging
import sys

class ColoredFormatter(logging.Formatter):
    # ANSI цветовые коды
    BLUE = "\033[36m"     # Cyan для даты
    GREEN = "\033[32m"    # Успех / Инфо
    YELLOW = "\033[33m"   # Предупреждения
    RED = "\033[31m"      # Ошибки
    RESET = "\033[0m"     # Сброс цвета

    COLORS = {
        'DEBUG': BLUE,
        'INFO': GREEN,
        'WARNING': YELLOW,
        'ERROR': RED,
        'CRITICAL': f"\033[1m{RED}" # Жирный красный
    }

    def format(self, record):
        log_color = self.COLORS.get(record.levelname, self.RESET)
        
        # Формируем строку: [ДАТА ВРЕМЯ] УРОВЕНЬ | СООБЩЕНИЕ
        format_str = f"[{self.BLUE}%(asctime)s{self.RESET}] {log_color}%(levelname)-7s{self.RESET} | {log_color}%(message)s{self.RESET}"
        formatter = logging.Formatter(format_str, datefmt="%Y-%m-%d %H:%M:%S")
        
        return formatter.format(record)

def setup_logger():
    """Инициализация глобального логгера"""
    logger = logging.getLogger()
    logger.setLevel(logging.INFO)
    
    # Очищаем дефолтные хендлеры, чтобы не было дублей
    if logger.hasHandlers():
        logger.handlers.clear()
        
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(ColoredFormatter())
    logger.addHandler(handler)

    for logger_name in ("uvicorn", "uvicorn.error", "uvicorn.access", "fastapi"):
        uv_logger = logging.getLogger(logger_name)
        uv_logger.handlers = [handler]
        uv_logger.propagate = False