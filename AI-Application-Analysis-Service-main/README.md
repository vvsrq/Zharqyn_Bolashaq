# 🧠 Zharqyn Bolashaq - AI Application Analysis Service

Микросервис на Python для асинхронного ИИ-анализа студенческих заявок на образовательные гранты. Разработан в рамках дипломного проекта образовательной платформы **Zharqyn Bolashaq**.

Сервис реализует концепцию **Human-in-the-Loop** (Глава 5.3): ИИ выступает исключительно в роли умного ассистента-суммаризатора для проверяющего (Админа) и **не** принимает финальных решений по выдаче гранта.

## 🚀 Технологический стек
* **Фреймворк:** FastAPI (Python 3.12+)
* **База данных:** PostgreSQL + `asyncpg` + SQLAlchemy 2.0 (Схема `ai_analysis`)
* **Брокер сообщений:** RabbitMQ + `aio-pika`
* **LLM Интеграция:** Google Gemini 1.5 Flash + LangChain + Pydantic (Structured Output)
* **Инфраструктура:** Docker & Docker Compose
* **Пакетный менеджер:** `uv` (ультрабыстрый аналог pip)

## ⚙️ Архитектура и Workflow
1. Основной **Java-сервис** принимает заявку от студента и кидает событие в очередь RabbitMQ (`analysis.requests`).
2. **AI Consumer** (Python) асинхронно ловит сообщение, очищает текст от мусора и спецсимволов.
3. Текст отправляется в **Google Gemini API** со строгим системным промптом.
4. LLM возвращает четко структурированный **JSON**, извлекая: выжимку (summary), достижения, цели, недостающую информацию и нестыковки в тексте (consistency warnings).
5. Данные сохраняются в **PostgreSQL** (тип `JSONB`).
6. Java-сервис забирает результат для фронтенда через REST API эндпоинт.

---

## 🛠 Установка и запуск (Локально)

### 1. Подготовка окружения
Убедитесь, что у вас установлены [Python 3.12+](https://www.python.org/) и [Docker](https://www.docker.com/).
Клонируйте репозиторий и установите зависимости с помощью пакетного менеджера `uv`:

```bash
# Установка uv (если еще не установлен)
curl -LsSf https://astral.sh/uv/install.sh | sh

# Создание виртуального окружения и установка зависимостей
uv venv
source .venv/bin/activate
uv pip install -r requirements.txt
```

### 2. Переменные окружения (.env)
Создайте файл `.env` в корне проекта и добавьте следующие настройки. 
*Примечание: Получите бесплатный API ключ Gemini в[Google AI Studio](https://aistudio.google.com/).*

```env
DATABASE_URL=postgresql+asyncpg://postgres:postgres_password@localhost:5433/zharqyn_db
RABBITMQ_URL=amqp://guest:guest@localhost:5673/
GEMINI_API_KEY=ваш_api_ключ_от_gemini
PROJECT_NAME="Zharqyn Bolashaq AI Service"
DEBUG=True
```

### 3. Запуск инфраструктуры (БД и Очередь)
Поднимите PostgreSQL и RabbitMQ в Docker-контейнерах:

```bash
docker compose up -d
```
* PostgreSQL будет доступен на порту `5433`.
* RabbitMQ будет доступен на порту `5673`.
* Админ-панель RabbitMQ доступна по адресу `http://localhost:15673` (guest/guest).
* FastAPI в Docker будет доступен по адресу `http://localhost:8001`.

### 4. Запуск микросервиса
Запустите FastAPI сервер вместе с фоновым слушателем RabbitMQ:

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
В консоли должно появиться сообщение: `🐰 RabbitMQ Consumer запущен. Ждем сообщения...`

---

## 🧪 Тестирование логики

Чтобы протестировать весь цикл без Java-бекенда, запустите скрипт-эмулятор:
```bash
python test_publisher.py
```
Скрипт сгенерирует тестовое эссе, положит его в RabbitMQ, микросервис его обработает и сохранит аналитику в БД.

---

## 📡 API Эндпоинты

### `GET /api/v1/health`
Проверка статуса сервиса (Health Check для Kubernetes).

### `GET /api/v1/analysis/{application_id}`
Получить результаты ИИ-анализа по UUID заявки. 
**Пример ответа:**
```json
{
  "application_id": "0f47982a-24a0-4210-8d67-dbf64c5ee75e",
  "analysis_data": {
    "summary": "Краткая выжимка эссе и мотивационного письма...",
    "extracted_achievements":["Победа в олимпиаде", "Волонтерство"],
    "stated_goals": "Академические и карьерные цели",
    "missing_information_flags": ["Не указан конкретный университет"],
    "consistency_warnings":["Хочет изучать ИИ, но пишет, что слаб в математике"],
    "reviewer_support_notes": "Заметка от ИИ: Обратите внимание на..."
  },
  "model_version": "gemini-2.5-flash",
  "generated_at": "2026-03-27T09:40:15Z",
  "status": "SUCCESS"
}
```
