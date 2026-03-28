# admin-service — Bolashaq

Микросервис административной панели.
Управление заявками абитуриентов и ролями пользователей. Доступ только для `ROLE_ADMIN`.

---

## Стек

- **Spring Boot 3.4.3**, Java 21, Gradle
- **Spring Security** + JWT (JJWT 0.12.5, HS256)
- **Spring Data JPA** + PostgreSQL (Supabase — общая БД с другими сервисами)
- **`ddl-auto: none`** — миграции принадлежат `application-service`, admin-service только читает/пишет данные
- **SpringDoc OpenAPI 2.8.5** — Swagger UI

---

## Порт

| Протокол | Порт |
|---|---|
| HTTP (REST) | **8087** |

Через gateway: `/api/v1/admin/**` → `localhost:8087`

---

## Авторизация

Все эндпоинты требуют `ROLE_ADMIN` в JWT.

**Напрямую (dev/Swagger):** `Authorization: Bearer <JWT-токен с ROLE_ADMIN>`

**Через gateway:** заголовки `X-User-Id`, `X-User-Email`, `X-User-Roles`, `X-Internal-Secret`

> Чтобы выдать роль ROLE_ADMIN пользователю, используй `POST /api/v1/admin/users/role`.

---

## API Endpoints

Все эндпоинты требуют `ROLE_ADMIN`. Префикс: `/api/v1/admin`

---

### Реестр заявок

#### `GET /api/v1/admin/applications`
Список заявок с фильтрацией и пагинацией.

**Query params:**
| Параметр | Тип | Описание |
|---|---|---|
| `search` | string | Поиск по ФИО или ИИН |
| `status` | enum | `DRAFT`, `SUBMITTED`, `UNDER_REVIEW`, `APPROVED`, `REJECTED`, `WAITING_DOCUMENTS`, `ENT_VERIFIED` |
| `dateFrom` | date (ISO) | Дата создания от (`2026-01-01`) |
| `dateTo` | date (ISO) | Дата создания до (`2026-03-31`) |
| `page` | int | Номер страницы (default: 0) |
| `limit` | int | Размер страницы (default: 20) |

**Ответ `200`:**
```json
{
  "content": [
    {
      "id": "uuid",
      "applicantName": "Сейткали Алибек Нурланович",
      "iin": "030512550012",
      "entScore": 125,
      "createdAt": "2026-03-27T16:51:37",
      "status": "SUBMITTED"
    }
  ],
  "page": 0,
  "limit": 20,
  "totalElements": 142,
  "totalPages": 8
}
```

---

#### `GET /api/v1/admin/applications/{id}`
Полная заявка с личными данными, образованием и приоритетами.

**Ответ `200`:**
```json
{
  "id": "uuid",
  "userId": "uuid",
  "userEmail": "user@example.com",
  "iin": "030512550012",
  "status": "SUBMITTED",
  "currentStep": "SUBMITTED",
  "submittedAt": "2026-03-27T18:00:00",
  "comment": null,
  "essay": "С ранних лет я участвовал в олимпиадах по математике и информатике...",
  "motivationLetter": "Я хочу обучаться по программе Bolashaq, потому что...",
  "createdAt": "...",
  "updatedAt": "...",
  "personalData": {
    "firstName": "Алибек",
    "lastName": "Сейткали",
    "patronymic": "Нурланович",
    "birthDate": "2003-05-12",
    "gender": "MALE",
    "phone": "+77771234567",
    "city": "Алматы",
    "address": "ул. Абая 10",
    "nationality": "Казах"
  },
  "education": {
    "schoolName": "НИШ",
    "graduationYear": 2021,
    "gpa": 4.8,
    "entScore": 125,
    "entCertificateNum": "ENT-2021-004567",
    "entProfile": "Математика"
  },
  "preferences": [
    { "priority": 1, "regionId": "Алматы", "universityId": "uuid", "programId": "uuid" }
  ],
  "achievements": [
    {
      "id": "uuid",
      "sortOrder": 1,
      "category": "OLYMPIAD",
      "title": "Республиканская олимпиада по математике",
      "organizer": "Министерство просвещения РК",
      "subjectArea": "Математика",
      "achievementLevel": "NATIONAL",
      "result": "FIRST_PLACE",
      "year": 2024,
      "description": "Первое место среди учащихся 11 классов"
    }
  ]
}
```

---

#### `PATCH /api/v1/admin/applications/{id}/status`
Изменить статус заявки.

**Тело запроса:**
```json
{
  "status": "UNDER_REVIEW"
}
```
**Ответ `200`:**
```json
{ "status": "ok", "message": "Статус заявки обновлён." }
```

---

#### `POST /api/v1/admin/applications/{id}/comment`
Добавить/обновить комментарий к заявке (видит абитуриент в своём профиле).

**Тело запроса:**
```json
{
  "comment": "Требуется дополнительная проверка сертификата ЕНТ."
}
```
**Ответ `200`:**
```json
{ "status": "ok", "message": "Комментарий добавлен." }
```

---

### Управление ролями

#### `POST /api/v1/admin/users/role`
Выдать роль пользователю по email.

**Тело запроса:**
```json
{
  "email": "newadmin@example.com",
  "roleName": "ROLE_ADMIN"
}
```
**Ответ `200`:**
```json
{ "status": "ok", "message": "Роль ROLE_ADMIN выдана пользователю newadmin@example.com" }
```

> Доступные роли в БД: `ROLE_USER`, `ROLE_ADMIN`

---

## Ошибки

```json
{ "status": "error", "message": "Описание ошибки" }
```

| HTTP | Когда |
|---|---|
| 400 | Заявка не найдена, пользователь не найден, роль не найдена, уже имеет роль |
| 401 | Нет JWT |
| 403 | JWT есть, но нет роли ROLE_ADMIN |
| 500 | Внутренняя ошибка |

---

## Структура пакетов

```
kz.bolashaq.adminservice
├── AdminServiceApplication
├── config/
│   ├── SecurityConfig        — ROLE_ADMIN для /api/v1/admin/**
│   └── SwaggerConfig         — Bearer JWT в Swagger
├── controller/
│   └── AdminController       — /api/v1/admin/**
├── dto/
│   ├── AdminApplicationListItem    — элемент списка (id, ФИО, ИИН, ЕНТ, дата, статус)
│   ├── AdminApplicationDetailResponse — полная заявка с достижениями и narrative
│   ├── AddCommentRequest
│   ├── UpdateStatusRequest
│   ├── AssignRoleRequest
│   ├── PageResponse<T>
│   └── ApiResponse
├── entity/
│   ├── Application, PersonalData, Education, Preference, Achievement — таблицы application-service
│   ├── User, Role                                        — таблицы auth-service
│   └── ApplicationStatus (enum)
├── exception/GlobalExceptionHandler
├── repository/
│   ├── AdminApplicationRepository  — JpaSpecificationExecutor для фильтрации
│   ├── AdminUserRepository
│   └── AdminRoleRepository
├── security/
│   ├── JwtService
│   └── JwtAuthenticationFilter
└── service/
    └── AdminService          — вся бизнес-логика
```

---

## Ключевые решения

### Shared DB (нет Liquibase)
Admin-service подключается к той же Supabase БД, что и остальные сервисы. `ddl-auto: none` — схему не трогает. Миграции — только в `application-service` и `auth-service`.

### JPA Specification для фильтрации
Динамические фильтры (search + status + dateRange) реализованы через `JpaSpecificationExecutor<Application>`. При поиске по ФИО выполняется LEFT JOIN с таблицей `personal_data`.

### Кросс-доменный доступ к данным
Admin-service читает таблицы `applications/personal_data/education` (owned by application-service) и пишет в `users/user_roles` (owned by auth-service). Допустимо т.к. это общая PostgreSQL БД монорепо.

---

## Swagger UI

`http://localhost:8087/swagger-ui.html`

Через gateway: `http://localhost:8080/swagger-ui.html` → выбрать **Admin Service**
