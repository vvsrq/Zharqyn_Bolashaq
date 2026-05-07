# gateway-ms — Bolashaq

API Gateway — единая точка входа для всех запросов.
Проверяет JWT-токены через gRPC и проксирует запросы к нужным микросервисам.

---

## Стек

- **Spring Boot 3.4.3**, Java 21, Gradle
- **Spring Cloud Gateway** — маршрутизация (реактивная, WebFlux)
- **gRPC client** — обращается к auth-service для валидации токенов
- **SpringDoc OpenAPI 2.8.5 (webflux)** — агрегация Swagger нескольких сервисов

---

## Порт

| Сервис | Порт |
|---|---|
| gateway-ms | **8080** |

Все клиенты (фронтенд, Postman) обращаются **только** на порт 8080.

---

## Маршруты

> **Важно:** порядок имеет значение — более специфичные маршруты стоят выше более общих.

| Route ID | Путь запроса | Куда проксируется | JWT |
|---|---|---|---|
| `career-ai` | `/api/v1/career/ai/**` | `http://ai-analysis-service:8000` (Python) | ✅ |
| `admin-ai` | `/api/v1/admin/ai/**` | `http://ai-analysis-service:8000` (Python) | ✅ |
| `career-session` | `/api/v1/career/session/**` | `http://application-service:8084` | ✅ |
| `auth-service-route` | `/api/v1/auth/**`, `/api/v1/users/**` | `http://auth-service:8081` | ❌ (публичный) |
| `catalog-service-route` | `/api/v1/catalog/**` | `http://catalog-service:8083` | ❌ (публичный) |
| `document-service-route` | `/api/v1/applications/*/documents` | `http://document-service:8085` | ✅ |
| `status-service-route` | `/api/v1/applications/*/status`, `/api/v1/public/**` | `http://status-service:8086` | ✅ / ❌ |
| `application-service-route` | `/api/v1/applications/**` | `http://application-service:8084` | ✅ |
| `admin-service-route` | `/api/v1/admin/**` | `http://admin-service:8087` | ✅ |
| `review-service-route` | `/api/v1/reviews/**` | `http://review-service:8088` | ✅ |
| `monitoring-service-route` | `/api/v1/monitoring/**` | `http://monitoring-service:8089` | ✅ |

---

## Как работает аутентификация

```
Клиент
  │
  │  GET /api/v1/users/me
  │  Authorization: Bearer eyJ...
  ▼
Gateway (AuthenticationFilter)
  │
  ├─ Открытый маршрут? → пропустить без проверки
  │
  ├─ Нет Authorization header? → 401
  │
  ├─ gRPC ValidateToken → auth-service:9091
  │       └─ Невалидный? → 401
  │
  ├─ Удаляет Authorization header
  ├─ Добавляет заголовки:
  │     X-User-Id: uuid
  │     X-User-Email: user@example.com
  │     X-User-Roles: ROLE_USER
  │     X-Internal-Secret: secret000
  │
  └─ Проксирует запрос в auth-service:8081
```

---

## Открытые маршруты (без JWT)

Эти пути пропускаются без проверки токена:

```
/api/v1/auth/**       — регистрация, вход, Google, refresh
/api/v1/catalog/**    — каталог программ (публичный)
/api/v1/public/**     — публичный статус заявки по ИИН
/v3/api-docs/**       — OpenAPI документация
/swagger-ui/**        — Swagger UI ресурсы
/swagger-ui.html      — Swagger UI страница
/webjars/**           — статические ресурсы
```

Все остальные маршруты (в том числе `/career/ai/**`, `/career/session/**`, `/applications/**`) требуют валидный JWT.

---

## Заголовки передаваемые downstream-сервисам

После успешной валидации JWT, gateway добавляет:

| Заголовок | Пример значения | Описание |
|---|---|---|
| `X-User-Id` | `550e8400-...` | UUID пользователя |
| `X-User-Email` | `user@example.com` | Email пользователя |
| `X-User-Roles` | `ROLE_USER` | Роли через запятую |
| `X-Internal-Secret` | `secret000` | Секрет для межсервисной авторизации |

> Заголовок `Authorization` **удаляется** перед пересылкой в downstream-сервис.

---

## Примеры запросов через gateway

### Через gateway с JWT (порт 8080)

```bash
# Получить токен
TOKEN=$(curl -s -X POST http://localhost:8080/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"Password123"}' \
  | grep -o '"accessToken":"[^"]*"' | cut -d'"' -f4)

# Создать сессию профориентации (D.2 → application-service)
curl -s -X POST http://localhost:8080/api/v1/career/session \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"source":"TEST","directions":["IT"],"selected":"IT","motivationDraft":"Хочу в IT."}'

# Вызов Python AI через gateway (D.1 → ai-analysis-service)
curl -s -X POST http://localhost:8080/api/v1/career/ai/test/submit \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"answers": [...]}'

# Без токена → 401
curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/api/v1/career/session
# → 401
```

---

## Swagger агрегация

Единый Swagger для всего проекта:
`http://localhost:8080/swagger-ui.html`

Переключение между сервисами — через выпадающее меню в Swagger UI:
- **Auth Service** → `/v3/api-docs/auth-service`
- **Catalog Service** → `/v3/api-docs/catalog-service`
- **Application Service** → `/v3/api-docs/application-service`
- **Document Service** → `/v3/api-docs/document-service`
- **Status Service** → `/v3/api-docs/status-service`
- **Admin Service** → `/v3/api-docs/admin-service`
- **Review Service** → `/v3/api-docs/review-service`
- **Monitoring Service** → `/v3/api-docs/monitoring-service`

---

## Структура пакетов

```
kz.bolashaq.gatewayms
├── GatewayMsApplication
├── filter/AuthenticationFilter   — глобальный фильтр (порядок: -1)
├── grpc/GrpcAuthClient           — gRPC клиент к auth-service:9091
└── validator/RouteValidator      — список открытых маршрутов
```

---

## Конфигурация application.yml (ключевые части)

```yaml
server:
  port: 8080

grpc:
  client:
    auth-service-grpc:
      address: 'static://localhost:9091'
      negotiation-type: plaintext
```

---

## Добавление нового микросервиса

При добавлении нового сервиса нужно:

1. **application.yml** — добавить route:
```yaml
- id: new-service-route
  uri: http://localhost:XXXX
  predicates:
    - Path=/api/v1/new/**
```
2. **RouteValidator.java** — если сервис публичный, добавить путь в `openApiEndpoints`
3. **application.yml** → `springdoc.swagger-ui.urls` — добавить для Swagger агрегации

---

## Запуск

1. Убедись что запущен `auth-service` (порт 8081, gRPC 9091)
2. Запусти `gateway-ms`
3. Все запросы идут через `http://localhost:8080`
