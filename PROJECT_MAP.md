# Zharqyn Bolashaq — Карта проекта

Дипломная образовательная платформа для подачи и оценки заявок на гос. гранты в Казахстане. Микросервисный стек: Java 21 / Spring Boot 3.4 + Python (FastAPI) + React 18 SPA. Один общий PostgreSQL (Supabase pooler), общая шина: Kafka (уведомления) и RabbitMQ (AI-пайплайн).

---

## 1. Структура корня

```
Zharqyn_Bolashaq_Diploma/
├── JarqynBolashaq-main/                  # Java backend monorepo (10 микросервисов)
├── AI-Application-Analysis-Service-main/ # Python (FastAPI) AI-сервис
└── frontend/                             # React + TS + Vite SPA
```

Один общий `docker-compose.yml` лежит внутри `JarqynBolashaq-main/` — он же поднимает и Python AI (`context: ../AI-Application-Analysis-Service-main`).

---

## 2. Высокоуровневая архитектура

```
                        ┌──────────────────────────┐
                        │   React SPA (Vite, 3000) │
                        └────────────┬─────────────┘
                                     │  /api/v1/**
                                     ▼
                        ┌──────────────────────────┐
                        │   gateway-ms  :8080      │ Spring Cloud Gateway (WebFlux)
                        │   AuthenticationFilter   │ + gRPC validate-token к auth
                        └─────┬──────────────┬─────┘
                              │              │
        ┌─────────────────────┼──────────────┼─────────────────────────┐
        ▼                     ▼              ▼                         ▼
  auth-service:8081    catalog:8083   application:8084           admin:8087
  (gRPC :9091)         (просмотр      (CRUD заявки + RabbitMQ    (модерация,
   JWT, OTP, OAuth2     программ/     publisher → AI)             комментарии,
   Google, Kafka prod   универов)                                 роли)
   notify-otp-topic)
        │                                        │
        ▼                                        ▼
        Kafka (notif-otp)               document:8085 (загрузка/верификация)
        ▼                                        ▼
  notification:8082                    status:8086 (статус заявки + публичный)
  SMTP (Spring Mail)                            │
                                                ▼
                                       review:8088 (Reviewer workspace,
                                                    AI-data fetch, scoring)
                                                │
                                                ▼
                                       monitoring:8089 (трекинг получателей
                                                       гранта: GPA, alerts)

                  RabbitMQ (analysis.requests)
                  ───────────────────────────►  AI-Analysis Service (FastAPI :8000)
                                                consumer → Gemini 1.5 Flash
                                                → schema ai_analysis.* (JSONB)
                                                ◄── pull by review-service
                                                    GET /api/v1/analysis/{id}
```

Все БД-инстансы реально один Supabase Postgres, разделены по таблицам/схемам.

---

## 3. Java backend (`JarqynBolashaq-main/`)

| Сервис | Порт | Роль | Доп. зависимости |
|---|---|---|---|
| `gateway-ms` | 8080 | Spring Cloud Gateway, JWT-фильтр, агрегатор Swagger | gRPC client → auth |
| `auth-service` | 8081 / gRPC 9091 | Регистрация, OTP-верификация, login, refresh, Google OAuth, profile, change-password | JPA, Redis (OTP cache), Kafka producer (`notification-otp-topic`), gRPC server |
| `notification-service` | 8082 | Kafka consumer → отправка OTP писем | Spring Kafka, Spring Mail |
| `catalog-service` | 8083 | Каталог университетов и программ (поиск, фильтры) | JPA, Liquibase |
| `application-service` | 8084 | CRUD заявки (черновик + 4 шага мастера + submit), публикует в RabbitMQ для AI-анализа | JPA, Spring Security (JWT), AMQP |
| `document-service` | 8085 | Загрузка/скачивание/верификация документов, multipart до 20MB | JPA, локальный том `/data/documents` |
| `status-service` | 8086 | Получение статуса заявки (приватно + публично по ИИН) | JPA |
| `admin-service` | 8087 | Админ-панель: список заявок, смена статуса, комментарии, назначение ролей | JPA, Redis |
| `review-service` | 8088 | Workspace ревьюера: подтягивает заявку + документы + AI-анализ, сохраняет оценки и финальное решение | JPA, HTTP client → AI service (`APP_AI_ANALYSIS_BASE_URL`) |
| `monitoring-service` | 8089 | Постгрант мониторинг: получатели, академические периоды, GPA, алерты | JPA |

Общие моменты:

- Java **21** + Spring Boot **3.4.3** + Gradle + единый `Dockerfile.service` (multi-stage, переменная `SERVICE_PATH`).
- JWT секрет, `APP_INTERNAL_SECRET`, БД-кредсы — все в `JarqynBolashaq-main/.env`. Liquibase ходит на 5432 (direct), Hibernate — на 6543 (pooler).
- Каждый сервис имеет одинаковую структуру пакета: `kz.bolashaq.<service>` → `controller / service / repository / entity / dto / config / security / exception`.
- OpenAPI (`springdoc`) на каждом сервисе. Гейтвей агрегирует Swagger UI на `/swagger-ui.html`.

### 3.1 Gateway

`gateway-ms/src/main/resources/application.yml` — список маршрутов:

| Path predicate | Куда |
|---|---|
| `/api/v1/auth/**`, `/api/v1/users/**` | auth-service |
| `/api/v1/catalog/**` | catalog-service |
| `/api/v1/applications/*/documents/**` | document-service (специфичный, выше) |
| `/api/v1/applications/*/status`, `/api/v1/public/**` | status-service (специфичный, выше) |
| `/api/v1/applications/**` | application-service (общий, последний) |
| `/api/v1/admin/**` | admin-service |
| `/api/v1/reviews/**` | review-service |
| `/api/v1/monitoring/**` | monitoring-service |

Фильтры: `AuthenticationFilter` (gateway-ms/src/main/java/kz/bolashaq/gatewayms/filter/) — извлекает Bearer-токен, валидирует через gRPC `auth-service:9091`, прокидывает X-User заголовки.

Прото-контракт: `gateway-ms/src/main/proto/auth.proto` (зеркало в `auth-service/src/main/proto/`).

### 3.2 Контроллеры (REST API)

**auth-service** (`/api/v1/auth`, `/api/v1/users`)
- `POST /auth/register` — регистрация (триггерит OTP в Kafka)
- `POST /auth/verify-otp` — подтверждение
- `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`
- `POST /auth/google` — id_token Google → JWT-пара
- `GET /users/me`, `POST /users/password/{request-otp,confirm}`

**catalog-service** (`/api/v1/catalog`)
- `GET /programs` (paged) / `GET /programs/{id}`
- `GET /universities` (по региону) / `GET /regions`
- `GET /filters` — справочник фильтров (regions/degrees/languages/entProfiles/score range)

**application-service** (`/api/v1/applications`)
- `POST /` — создать черновик; `GET /me` — мои заявки; `GET /{id}` — деталь
- `PATCH /{id}/personal | /education | /preferences | /achievements | /narrative` — пошаговое заполнение
- `POST /{id}/submit` — отправка → публикация в RabbitMQ `analysis.requests`

**document-service** (`/api/v1/applications/{applicationId}/documents`)
- `POST` (JSON метаданные) и `POST` (multipart) — загрузка
- `GET /` (список), `GET /{documentId}/download`
- `PATCH /{documentId}/verification` — APPROVED/REJECTED + комментарий
- `DELETE /{documentId}`

**status-service**
- `GET /api/v1/applications/{id}/status` (auth)
- `GET /api/v1/public/application-status?iin=...` (public)

**admin-service** (`/api/v1/admin`)
- `GET /applications` (фильтры: search, status, dateFrom, dateTo, paged)
- `GET /applications/{id}` — детальная карточка
- `PATCH /applications/{id}/status`, `POST /applications/{id}/comment`
- `POST /users/role` — назначение ROLE_REVIEWER / ROLE_ADMIN

**review-service** (`/api/v1/reviews`)
- `GET /assignments/me` — назначенные мне заявки
- `GET /applications/{applicationId}` — workspace (заявка + документы + AI-анализ)
- `POST /applications/{applicationId}/assign` — назначить ревьюера (admin)
- `PUT /applications/{applicationId}/assessment` — сохранить scores + recommendation + ai-override note
- `POST /applications/{applicationId}/decision` — финализировать (APPROVE/REJECT/REQUEST_DOCUMENTS)

**monitoring-service** (`/api/v1/monitoring`)
- `POST /applications/{applicationId}/activate` — активировать получателя гранта
- `GET /applications/{applicationId}` / `GET /recipients` (фильтры по статусу/комплаенсу)
- `POST /applications/{applicationId}/periods` — внести GPA/credits/attendance/compliance за период
- `PATCH /applications/{applicationId}/alerts/{alertId}` — статус алерта (OPEN/ACK/RESOLVED)
- `GET /dashboard/summary` — агрегированная сводка

### 3.3 Доменная модель (ключевые таблицы)

- **users** (auth) + **roles** + **user_roles**. Роли: `ROLE_USER`, `ROLE_ADMIN`, `ROLE_REVIEWER` (доп. миграция v2).
- **applications** + **personal_data** (1:1) + **education** (1:1) + **preferences** (1:N, до 4 priority) + **achievements** (v2) + narrative-поля `essay`, `motivation_letter` (v3).
  - Статус: `DRAFT, SUBMITTED, ENT_VERIFIED, UNDER_REVIEW, APPROVED, REJECTED, WAITING_DOCUMENTS`.
- **documents** + verification-поля (v2: status/comment/reviewer/at) + опциональная связь с achievement (v3).
- **universities** + **programs** (с `ent_profile`, `passing_score`, `grant_count`, языки).
- **review_assignments** + **review_assessments** + **review_scores** (criterion_code → score 0–N).
- **monitoring_recipients** + **monitoring_period_records** (UNIQUE по recipient+period_code) + **monitoring_alerts**.
- AI: схема `ai_analysis.analysis_results` (JSONB-поле `structured_output`, статус, model_version, generated_at).

Сами JPA-сущности **дублируются** в нескольких сервисах (admin/review/document/monitoring имеют свои read-only `Application`, `User`, `PersonalData`, `Document` и т.п.) — общий Postgres шарится напрямую.

### 3.4 Асинхронные потоки

- **Kafka topic `notification-otp-topic`**: producer — `auth-service.AuthService` (регистрация / запрос смены пароля); consumer — `notification-service.kafka.KafkaConsumer` → `EmailService.sendOtpEmail`. Concurrency 3.
- **RabbitMQ queue `analysis.requests`**: producer — `application-service.AiAnalysisPublisher` (вызывается при submit / обновлении narrative). Payload: `{application_id, essay_text, motivation_text}`. Consumer — Python AI service.
- **OAuth Google**: id_token проверяется `google-api-client` в auth-service.
- **Redis**: используется auth (OTP-кеш, JWT blacklist) и admin-service.

---

## 4. AI-сервис (`AI-Application-Analysis-Service-main/`)

FastAPI 0.110 + asyncpg + SQLAlchemy 2.0 (async) + LangChain + Gemini 1.5 Flash + aio-pika. Менеджер пакетов — `uv`. Python 3.12.

```
app/
├── main.py                  FastAPI + lifespan(start_consumer)
├── api/                     (пусто — REST живёт прямо в main.py)
├── core/
│   ├── config.py            Settings (DATABASE_URL, RABBITMQ_URL, GEMINI_API_KEY)
│   ├── database.py          async engine; авто-обход PgBouncer (NullPool, statement_cache_size=0)
│   └── rabbitmq.py
├── consumers/
│   └── rmq_consumer.py      слушает analysis.requests, оркестрирует анализ
├── services/
│   ├── text_processor.py    sanitize() — убирает control chars, обрезает до 30000 символов
│   └── llm_service.py       AIService.analyze_application() — промпт + Gemini
├── models/
│   └── analysis.py          AIAnalysisRecord (schema=ai_analysis, JSONB)
└── schemas/
    └── analysis.py          AIAnalysisLLMOutput, AIAnalysisResponse (Pydantic)
```

### 4.1 Эндпоинты

- `GET /api/v1/health` — статус и наличие LLM ключа.
- `GET /api/v1/analysis/{application_id}` — забор результата по UUID заявки. Используется review-service.

### 4.2 Контракт LLM-output

Pydantic-модель `AIAnalysisLLMOutput`:
- `summary: str` — выжимка (≤150 слов)
- `extracted_achievements: List[str]`
- `stated_goals: str`
- `missing_information_flags: List[str]`
- `consistency_warnings: List[str]`
- `reviewer_support_notes: str`

Промпт строго advisory: «Your role is STRICTLY ADVISORY. You do not make final decisions or calculate scores.» (Human-in-the-Loop, Глава 5.3 диплома).

При ошибке Gemini сохраняется запись со статусом `FAILED` (model_version фиксирован — `gemini-1.5-flash`).

### 4.3 Инфраструктура

- Локальный `docker-compose.yml` поднимает Postgres (5433), RabbitMQ (5673/15673), сервис на 8001 (snapshot для разработки изолированно).
- В корневом `JarqynBolashaq-main/docker-compose.yml` сервис называется `ai-analysis-service` и слушает 8000 (порт переопределён).

---

## 5. Frontend (`frontend/`)

React 18 + Vite 5 + TypeScript 5.5 + Tailwind. Стейт — Zustand (persist), формы — react-hook-form + zod, HTTP — axios с interceptors (JWT + auto-refresh), маршрутизация — react-router v6, иконки — lucide-react, тосты — react-hot-toast, Google OAuth — `@react-oauth/google`.

Vite proxy: `/api` → `VITE_API_PROXY_TARGET || http://localhost:8080` (gateway).

```
src/
├── api/           client.ts (axios + 401 refresh queue), auth, applications, catalog,
│                  documents, status, admin, review, monitoring  (ровно 1:1 с REST бекендом)
├── components/
│   ├── layout/    Layout.tsx (MainLayout, DashboardLayout, AdminLayout,
│   │              ProtectedRoute, GuestRoute, RoleRoute), Header, Footer
│   ├── ui/        index.tsx (общие UI-примитивы)
│   └── review/    AiAnalysisCard.tsx (карточка с AI-выжимкой для ревьюера)
├── hooks/         useAuth.ts (login, register, otp, logout, refresh)
├── pages/
│   ├── public/    LandingPage, CatalogPage, CheckStatusPage
│   ├── auth/      LoginPage, RegisterPage, VerifyOtpPage, ForgotPasswordPage
│   ├── applicant/ DashboardPage, ApplicationWizardPage (4 шага), ApplicationDetailPage
│   ├── reviewer/  ReviewerAssignmentsPage, ReviewerWorkspacePage
│   └── admin/     AdminApplicationsPage, AdminApplicationDetailPage,
│                  AdminMonitoringDashboardPage, AdminMonitoringRecipientPage
├── store/         authStore.ts (tokens+user, persist→localStorage), applicationStore.ts
├── types/         index.ts — зеркало DTO бэкенда (Application, Catalog, Documents,
│                  Status, Admin, Review, Monitoring + все enum'ы статусов)
├── router.tsx     дерево роутов с гардами по ролям
├── App.tsx, main.tsx, index.css
```

### 5.1 Роли и роутинг

| Группа | Роуты | Гард |
|---|---|---|
| Публичные | `/`, `/catalog`, `/check-status` | — |
| Только гость | `/login`, `/register`, `/verify-otp`, `/forgot-password` | `<GuestRoute>` |
| Authenticated USER | `/dashboard`, `/application/:id`, `/application/:id/edit` | `<ProtectedRoute>` |
| REVIEWER + ADMIN | `/review`, `/review/applications/:id` | `<RoleRoute allowedRoles=['REVIEWER','ADMIN']>` |
| Только ADMIN | `/admin`, `/admin/applications/:id`, `/admin/monitoring`, `/admin/monitoring/:applicationId` | `<RoleRoute allowedRoles=['ADMIN']>` |

### 5.2 Auth-флоу на клиенте

- Токены кладутся в `useAuthStore` (Zustand persist).
- `client.ts` подмешивает `Authorization: Bearer ...` в запросы.
- На 401 пытается `POST /api/v1/auth/refresh` (с очередью параллельных запросов через `failedQueue`); при провале — `logout()` + redirect `/login`.

---

## 6. Бизнес-флоу (целиком)

1. **Студент регистрируется** → auth-service создаёт юзера → Kafka `notification-otp-topic` → notification-service шлёт OTP → подтверждение `/auth/verify-otp`.
2. **Создание заявки**: applicant авторизован → `POST /applications` (DRAFT) → проходит мастер `Step1Personal → Step2Education → Step3Preferences → Step4Documents (+ achievements + narrative)`. Документы шлёт уже document-service.
3. **Submit**: `POST /applications/{id}/submit` → статус SUBMITTED, application-service публикует в RabbitMQ. Python AI-сервис принимает, чистит текст, спрашивает Gemini, кладёт результат в `ai_analysis.analysis_results` (SUCCESS/FAILED).
4. **Админ** в `admin-service` назначает ревьюера (`POST /admin/users/role` для выдачи роли + `POST /reviews/applications/{id}/assign`).
5. **Reviewer** заходит в workspace: review-service агрегирует заявку + документы + тянет AI-анализ из FastAPI по `APP_AI_ANALYSIS_BASE_URL`, отображает `AiAnalysisCard`. Заполняет scores, justification, `ai_override_note`, отправляет recommendation.
6. **Финализация**: `POST /reviews/applications/{id}/decision` со статусом APPROVED/REJECTED/WAITING_DOCUMENTS. Статус апдейтится в applications-таблице (общая БД), читается через status-service / public endpoint по ИИН.
7. **Постгрант мониторинг**: monitoring-service активирует получателя, записывает GPA по периодам, генерит alerts, выдаёт dashboard summary админу.

---

## 7. Запуск

### Полный стек
```bash
cd JarqynBolashaq-main
# .env уже содержит Supabase кредсы, Gmail SMTP, JWT_SECRET
docker compose up --build -d
```
Поднимает: redis, kafka, rabbitmq, все 9 Java сервисов, ai-analysis-service.
- Gateway: http://localhost:8080
- Swagger UI: http://localhost:8080/swagger-ui.html
- RabbitMQ UI: http://localhost:15672 (guest/guest)
- AI service: http://localhost:8000/api/v1/health

### AI-сервис изолированно
```bash
cd AI-Application-Analysis-Service-main
uv venv && source .venv/bin/activate && uv pip install -r requirements.txt
docker compose up -d   # postgres:5433, rabbitmq:5673/15673, ai:8001
uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev     # 3000, проксирует /api на http://localhost:8080
```

---

## 8. Где что искать (cheat-sheet)

| Хочешь… | Идёшь сюда |
|---|---|
| Добавить REST эндпоинт | `JarqynBolashaq-main/<svc>/src/main/java/kz/bolashaq/<svc>/controller/` |
| Поправить роуты гейтвея | `JarqynBolashaq-main/gateway-ms/src/main/resources/application.yml` |
| Изменить JWT-фильтр / X-User headers | `gateway-ms/.../filter/AuthenticationFilter.java` |
| Поменять схему БД | `<svc>/src/main/resources/db/changelog/changes/v*.sql` (+ master.xml) |
| Поправить промпт LLM | `AI-Application-Analysis-Service-main/app/services/llm_service.py` |
| Добавить поле в AI-output | `app/schemas/analysis.py` (Pydantic) |
| Поменять очередь/payload AI | `application-service/.../service/AiAnalysisPublisher.java` ↔ `app/consumers/rmq_consumer.py` |
| Email шаблоны | `notification-service/.../service/EmailService.java` |
| Добавить страницу UI | `frontend/src/pages/<role>/` + регистрация в `frontend/src/router.tsx` |
| Новый API-вызов | `frontend/src/api/<domain>.ts` (+ типы в `src/types/index.ts`) |
| Гард по роли | `frontend/src/components/layout/Layout.tsx` (`RoleRoute`) |
| Состояние (стор) | `frontend/src/store/authStore.ts`, `applicationStore.ts` |

---

## 9. Замечания и зоны риска

- **Секреты в репо**: `JarqynBolashaq-main/.env` содержит реальные пароли Supabase, JWT_SECRET, SMTP-пароль. Перед публикацией ротировать.
- **Дублирование сущностей**: `Application`/`User`/`PersonalData` объявлены отдельно в admin-, review-, document-, monitoring-сервисах. Это намеренно (read-only через shared DB), но любое изменение схемы требует синхронной правки во всех местах.
- **Liquibase vs JPA**: ddl-auto=`validate` — миграции обязательно через Liquibase. На prod Hibernate ходит через PgBouncer (6543, prepareThreshold=0), Liquibase — через прямой 5432.
- **AI-сервис**: при отсутствии `GEMINI_API_KEY` поднимется, но вернёт `FAILED` для каждого сообщения. Health-check проходит независимо.
- **Frontend `/admin/monitoring`** маршруты есть в роутере, но в README не описаны — это активная фича.
- В `JarqynBolashaq-main/admin-service/` присутствует папка `build/` — артефакты, не следует трогать руками.
