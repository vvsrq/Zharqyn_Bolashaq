FROM python:3.12-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

# Устанавливаем uv
RUN pip install --no-cache-dir uv

# Копируем только файлы зависимостей сначала (для кэширования слоев Docker)
COPY pyproject.toml uv.lock ./

# Устанавливаем зависимости (создаст .venv внутри контейнера)
RUN uv sync --frozen --no-dev

# Копируем исходный код бота
COPY app ./app
# COPY .env .env (если локально, но в докере мы прокидываем из корня, так что не нужно)

# Запускаем через uv run (он сам подхватит виртуальное окружение .venv)
CMD ["uv", "run", "python", "-m", "app.main"]