# status-service — Жаркын Болашак

Микросервис статусов заявок абитуриентов.
Реализует два сценария:
1. **Личный кабинет** — абитуриент смотрит статус своей заявки по ID (требует JWT)
2. **Лендинг** — любой человек проверяет статус по ИИН (публичный эндпоинт, без JWT)

> Сервис **только читает** данные. Он не создаёт и не изменяет никакие записи.
> Статусы меняет будущий **review-сервис** (не существует на момент написания документации).

---

## Стек

- **Spring Boot 3.4.3**, Java 21, Gradle
- **Spring Security** + JWT (JJWT 0.12.5, HS256)
- **Spring Data JPA** + PostgreSQL (Supabase, общая БД)
- **Без Liquibase** — сервис не владеет ни одной таблицей, `ddl-auto: none`
- **SpringDoc OpenAPI 2.8.5** — Swagger UI

---

## Порт

| Сервис | Порт |
|---|---|
| status-service | **8086** |

Через gateway:
- `/api/v1/applications/*/status` → `localhost:8086`
- `/api/v1/public/**` → `localhost:8086`

> Оба маршрута добавлены в gateway **выше** application-service route (более специфичные).
> `/api/v1/public/**` добавлен в `RouteValidator.openApiEndpoints` — gateway не требует JWT для этого пути.

---

## База данных (Supabase PostgreSQL — только чтение)

Сервис читает только таблицу `applications`, которой **владеет application-service**.
Никаких собственных таблиц нет. Никаких Liquibase changesets нет.
`ddl-auto: none` — Hibernate не пытается создавать или валидировать схему.

### Используемые поля из таблицы `applications`
| Колонка | Зачем нужна |
|---|---|
| id | Идентификатор заявки |
| user_id | Проверка что заявка принадлежит текущему пользователю |
| iin | Поиск по ИИН для публичного эндпоинта |
| status | Текущий статус заявки |
| current_step | Текущий шаг мастера |
| submitted_at | Дата подачи |
| comment | Комментарий от проверяющего (причина отказа, что донести) |

---

## Статусы заявки (enum `ApplicationStatus`)

| Статус | Описание |
|---|---|
| `DRAFT` | Черновик, не подана |
| `SUBMITTED` | Подана, ожидает проверки |
| `ENT_VERIFIED` | ЕНТ результаты подтверждены |
| `UNDER_REVIEW` | На рассмотрении приёмной комиссии |
| `APPROVED` | Одобрена, грант выдан |
| `REJECTED` | Отклонена (причина в поле `comment`) |
| `WAITING_DOCUMENTS` | Требуются дополнительные документы (что именно — в `comment`) |

---

## Авторизация

### Защищённый эндпоинт (`/api/v1/applications/{id}/status`)
Требует JWT. Дополнительно проверяет что `userId` из токена совпадает с `application.userId`.

**Через gateway:** заголовки `X-User-Id`, `X-User-Email`, `X-User-Roles`, `X-Internal-Secret`.
**Напрямую:** `Authorization: Bearer <JWT>`.

### Публичный эндпоинт (`/api/v1/public/application-status`)
**Не требует JWT.** Открыт для всех — предназначен для лендинга где любой человек может проверить статус по ИИН абитуриента.

В `SecurityConfig` путь `/api/v1/public/**` добавлен в `permitAll()`.
В `RouteValidator` gateway'а путь `/api/v1/public/**` добавлен в `openApiEndpoints` (список путей без JWT).

---

## API Endpoints

### `GET /api/v1/applications/{id}/status` *(требует JWT)*
Статус заявки для личного кабинета. Пользователь может смотреть только свои заявки.

**Ответ `200`:**
```json
{
  "id": "7415f82f-3ab2-464d-bd16-98e569b7e87a",
  "iin": "030512550012",
  "status": "SUBMITTED",
  "currentStep": "SUBMITTED",
  "submittedAt": "2026-03-27T17:30:00",
  "comment": null
}
```

**Пример при отказе:**
```json
{
  "id": "uuid",
  "iin": "030512550012",
  "status": "REJECTED",
  "currentStep": "SUBMITTED",
  "submittedAt": "2026-03-27T17:30:00",
  "comment": "ЕНТ сертификат не соответствует заявленному профилю"
}
```

**Пример при ожидании документов:**
```json
{
  "id": "uuid",
  "iin": "030512550012",
  "status": "WAITING_DOCUMENTS",
  "currentStep": "SUBMITTED",
  "submittedAt": "2026-03-27T17:30:00",
  "comment": "Необходимо загрузить оригинал аттестата об окончании школы"
}
```

---

### `GET /api/v1/public/application-status?iin=XXXXXXXXXXXX` *(без JWT)*
Публичная проверка статуса по ИИН. Для лендинга.

**Query параметр:** `iin` — ровно 12 цифр, иначе 400.

**Ответ `200`:** та же структура что и `/status` выше.

**Ответ `400` если ИИН не найден:**
```json
{
  "status": "error",
  "message": "Заявка с ИИН 030512550012 не найдена"
}
```

> **Важно:** поиск по ИИН работает только если абитуриент заполнил шаг `/personal` (там ИИН сохраняется в `applications.iin`). Если личные данные не заполнены — `iin` в таблице `null` и заявка не найдётся.

---

## Ошибки

```json
{
  "status": "error",
  "message": "Описание ошибки"
}
```

| HTTP | Когда |
|---|---|
| 400 | Заявка не найдена, нет доступа к заявке, неверный формат ИИН |
| 401 | Нет JWT для защищённого эндпоинта |
| 403 | Неверный X-Internal-Secret от gateway |
| 500 | Внутренняя ошибка сервера |

---

## Структура пакетов

```
kz.bolashaq.statusservice
├── StatusServiceApplication
├── config/
│   ├── SecurityConfig          — /api/v1/public/** открыт, остальное требует JWT
│   └── SwaggerConfig           — Bearer JWT в Swagger UI
├── controller/
│   ├── StatusController        — GET /api/v1/applications/{id}/status (JWT)
│   └── PublicStatusController  — GET /api/v1/public/application-status (без JWT)
├── dto/
│   └── ApplicationStatusResponse — id, iin, status, currentStep, submittedAt, comment
├── entity/
│   ├── Application             — read-only проекция таблицы applications
│   └── enums/ApplicationStatus
├── exception/
│   └── GlobalExceptionHandler
├── repository/
│   └── ApplicationRepository   — findById, findByIin
├── security/
│   ├── JwtService              — extractAllClaims, isTokenValid
│   └── JwtAuthenticationFilter — gateway headers → principal=userId; JWT → principal=userId
└── service/
    └── StatusService           — getStatusById (с проверкой владельца), getStatusByIin
```

---

## Ключевые технические решения

### Read-only сервис, нет Liquibase
`ddl-auto: none` — Hibernate не трогает схему. Не нужен Liquibase и нет changesets.
Сервис просто подключается к БД и читает таблицу `applications`.

### Поиск по ИИН — денормализация
`applications.iin` — это денормализованная копия ИИН из `personal_data`.
Она заполняется application-service при вызове `PATCH /personal`.
Это позволяет делать быстрый `SELECT ... WHERE iin = ?` без JOIN с personal_data.

### Проверка владельца
`GET /applications/{id}/status` — проверяет `application.userId == UUID.fromString(auth.getName())`.
Если не совпадает — возвращает 400 "Нет доступа к этой заявке" (не 403, чтобы не раскрывать существование заявки).

### Публичный эндпоинт — только последняя заявка
`findByIin(iin)` возвращает `Optional<Application>` — одну заявку.
Если у абитуриента несколько заявок с одним ИИН (теоретически возможно), вернётся первая найденная.
В будущем можно изменить на `findTopByIinOrderByCreatedAtDesc` для получения самой последней.

### Подключение к БД (Supabase PgBouncer)
- **JPA запросы:** порт `6543` (Transaction mode) + `prepareThreshold=0`
- **Liquibase:** отсутствует
- HikariCP: `maximum-pool-size: 3`, `minimum-idle: 1`

---

## Порядок запуска

**status-service может запускаться в любое время после application-service.**

Причина: нет Liquibase миграций, просто читает таблицу `applications`.
Если application-service ещё не создал таблицу — первый запрос упадёт, но сервис запустится.

---

## Связь с review-сервисом (будущий)

Поле `comment` и смена статусов (`APPROVED`, `REJECTED`, `WAITING_DOCUMENTS` и т.д.) — зона ответственности **review-сервиса**, который будет написан отдельно.

Review-сервис будет напрямую обновлять поля `status` и `comment` в таблице `applications`.
Status-service просто читает эти данные и отдаёт абитуриенту.

---

## Swagger UI

`http://localhost:8086/swagger-ui.html`

Через gateway: `http://localhost:8080/swagger-ui.html` → выбрать **Status Service**
