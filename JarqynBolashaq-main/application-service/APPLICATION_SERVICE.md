# application-service — Жаркын Болашак

Микросервис управления заявками абитуриентов.
Отвечает за создание черновика заявки и пошаговое заполнение мастера: личные данные, образование, выбор направлений, финальную подачу.

**Документы** — отдельный микросервис `document-service` (порт 8085).
**Статус заявки** — отдельный микросервис `status-service` (порт 8086).

---

## Стек

- **Spring Boot 3.4.3**, Java 21, Gradle
- **Spring Security** + JWT (JJWT 0.12.5, HS256)
- **Spring Data JPA** + PostgreSQL (Supabase, общая БД)
- **Liquibase** — создаёт и управляет таблицами `applications`, `personal_data`, `education`, `preferences`
- **SpringDoc OpenAPI 2.8.5** — Swagger UI

---

## Порт

| Сервис | Порт |
|---|---|
| application-service | **8084** |

Через gateway: `/api/v1/applications/**` → `localhost:8084`

> **Важно:** gateway роутит более специфичные пути раньше. `/api/v1/applications/*/documents` идёт в document-service, `/api/v1/applications/*/status` — в status-service. Остальное попадает в application-service.

---

## База данных (Supabase PostgreSQL — общая)

Этот сервис **владеет** миграциями для 4 таблиц. Другие сервисы могут их читать.

### Таблица `applications`
| Колонка | Тип | Описание |
|---|---|---|
| id | UUID PK | `gen_random_uuid()` |
| user_id | UUID NOT NULL | UUID пользователя из JWT (`id` claim) |
| user_email | VARCHAR(255) NOT NULL | Email пользователя из JWT |
| iin | VARCHAR(12) | ИИН (12 цифр) — заполняется при шаге personal, дублируется сюда для публичного поиска по ИИН в status-service |
| status | VARCHAR(50) NOT NULL | Статус заявки (enum, default: `DRAFT`) |
| current_step | VARCHAR(50) | Текущий шаг мастера (default: `PERSONAL`) |
| submitted_at | TIMESTAMP | Дата финальной подачи заявки |
| comment | TEXT | Комментарий от проверяющего (заполняет review-сервис, не абитуриент) |
| created_at | TIMESTAMP NOT NULL | Дата создания, default NOW() |
| updated_at | TIMESTAMP NOT NULL | Дата последнего изменения, `@UpdateTimestamp` |

**Индексы:** `user_id`, `iin`, `status`

### Таблица `personal_data`
One-to-One с `applications` (UNIQUE на `application_id`).

| Колонка | Тип | Описание |
|---|---|---|
| id | UUID PK | |
| application_id | UUID UNIQUE FK | → applications.id ON DELETE CASCADE |
| first_name | VARCHAR(100) | Имя |
| last_name | VARCHAR(100) | Фамилия |
| patronymic | VARCHAR(100) | Отчество |
| birth_date | DATE | Дата рождения |
| gender | VARCHAR(10) | `MALE` / `FEMALE` |
| phone | VARCHAR(20) | Телефон |
| city | VARCHAR(100) | Город |
| address | TEXT | Адрес |
| nationality | VARCHAR(100) | Национальность |

### Таблица `education`
One-to-One с `applications` (UNIQUE на `application_id`).

| Колонка | Тип | Описание |
|---|---|---|
| id | UUID PK | |
| application_id | UUID UNIQUE FK | → applications.id ON DELETE CASCADE |
| school_name | VARCHAR(255) | Название школы |
| graduation_year | INTEGER | Год окончания |
| gpa | NUMERIC(4,2) | Средний балл аттестата (0.00–5.00) |
| ent_score | INTEGER | Итоговый балл ЕНТ (0–140) |
| ent_certificate_num | VARCHAR(100) | Номер сертификата ЕНТ |
| ent_profile | VARCHAR(100) | Профильный предмет ЕНТ (напр. `Математика`) |

### Таблица `preferences`
One-to-Many с `applications`. Максимум 4 записи на одну заявку.

| Колонка | Тип | Описание |
|---|---|---|
| id | UUID PK | |
| application_id | UUID FK | → applications.id ON DELETE CASCADE |
| priority | INTEGER NOT NULL | 1–4, уникален в рамках одной заявки |
| region_id | VARCHAR(255) | Регион (строка, напр. `Алматы`) |
| university_id | UUID | UUID вуза из catalog-service |
| program_id | UUID | UUID программы из catalog-service |

**Constraint:** UNIQUE `(application_id, priority)`

---

## Статусы заявки (enum `ApplicationStatus`)

| Статус | Описание | Кто устанавливает |
|---|---|---|
| `DRAFT` | Черновик, редактируется | application-service (при создании) |
| `SUBMITTED` | Подана финально | application-service (`/submit`) |
| `ENT_VERIFIED` | ЕНТ результаты проверены | review-сервис (будущий) |
| `UNDER_REVIEW` | На рассмотрении комиссии | review-сервис (будущий) |
| `APPROVED` | Одобрена, грант выдан | review-сервис (будущий) |
| `REJECTED` | Отклонена | review-сервис (будущий) |
| `WAITING_DOCUMENTS` | Ожидание доп. документов | review-сервис (будущий) |

> **Редактировать** заявку (шаги personal/education/preferences) можно только в статусе `DRAFT` или `WAITING_DOCUMENTS`.

---

## Авторизация

**Через gateway (production):** заголовки `X-User-Id`, `X-User-Email`, `X-User-Roles`, `X-Internal-Secret`.
**Напрямую (dev/Swagger):** `Authorization: Bearer <JWT>`.

JWT содержит claims: `sub` (email), `id` (UUID пользователя), `roles`.

`principal.getName()` в контроллерах возвращает **userId (UUID как String)**.
`auth.getCredentials()` возвращает **email** пользователя.

Все эндпоинты требуют JWT. Публичных эндпоинтов нет (они в status-service).

---

## API Endpoints

Префикс: `/api/v1/applications`

### `POST /api/v1/applications`
Создать черновик заявки. Тело не нужно.

**Ответ `201`:**
```json
{
  "id": "7415f82f-3ab2-464d-bd16-98e569b7e87a",
  "iin": null,
  "status": "DRAFT",
  "currentStep": "PERSONAL",
  "submittedAt": null,
  "createdAt": "2026-03-27T16:51:37",
  "updatedAt": null
}
```

---

### `GET /api/v1/applications/me`
Список всех заявок текущего пользователя (кратко), отсортированных по дате создания DESC.

**Ответ `200`:** массив `ApplicationSummaryResponse`

---

### `GET /api/v1/applications/{id}`
Полная заявка с вложенными данными: personalData, education, preferences.

**Ответ `200`:**
```json
{
  "id": "uuid",
  "userId": "uuid",
  "userEmail": "user@example.com",
  "iin": "030512550012",
  "status": "DRAFT",
  "currentStep": "EDUCATION",
  "submittedAt": null,
  "comment": null,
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
  "education": null,
  "preferences": []
}
```

---

### `PATCH /api/v1/applications/{id}/personal`
Шаг 1 мастера — личные данные абитуриента.
После сохранения `currentStep` → `"EDUCATION"`.
Поле `iin` из этого запроса дублируется в таблицу `applications.iin` для публичного поиска.

**Тело:**
```json
{
  "firstName": "Алибек",
  "lastName": "Сейткали",
  "patronymic": "Нурланович",
  "birthDate": "2003-05-12",
  "gender": "MALE",
  "phone": "+77771234567",
  "city": "Алматы",
  "address": "ул. Абая 10",
  "nationality": "Казах",
  "iin": "030512550012"
}
```

**Ответ `200`:** полный `ApplicationResponse`

---

### `PATCH /api/v1/applications/{id}/education`
Шаг 2 мастера — образование и данные ЕНТ.
После сохранения `currentStep` → `"PREFERENCES"`.

**Тело:**
```json
{
  "schoolName": "Назарбаев Интеллектуальная Школа",
  "graduationYear": 2021,
  "gpa": 4.8,
  "entScore": 115,
  "entCertificateNum": "ENT-2021-004567",
  "entProfile": "Математика"
}
```

**Ответ `200`:** полный `ApplicationResponse`

---

### `PATCH /api/v1/applications/{id}/preferences`
Шаг 3 мастера — выбор направлений (до 4 приоритетов).
Каждый вызов **полностью заменяет** предыдущие приоритеты (DELETE + INSERT).
После сохранения `currentStep` → `"DOCUMENTS"`.

**Тело:**
```json
{
  "preferences": [
    {
      "priority": 1,
      "regionId": "Алматы",
      "universityId": "11111111-1111-1111-1111-111111111111",
      "programId": "aaaa0001-0000-0000-0000-000000000001"
    },
    {
      "priority": 2,
      "regionId": "Астана",
      "universityId": "22222222-2222-2222-2222-222222222222",
      "programId": "aaaa0002-0000-0000-0000-000000000002"
    }
  ]
}
```

**Ответ `200`:** полный `ApplicationResponse`

---

### `POST /api/v1/applications/{id}/submit`
Финальная подача заявки. Тело не нужно.

**Проверки перед подачей:**
- Статус должен быть `DRAFT` или `WAITING_DOCUMENTS`
- `personalData` должен быть заполнен
- `education` должен быть заполнен
- `preferences` не должен быть пустым
- Документы **не обязательны** (проверяет review-сервис)

После успешной подачи: `status` → `SUBMITTED`, `currentStep` → `"SUBMITTED"`, фиксируется `submittedAt`.

**Ответ `200`:** полный `ApplicationResponse` с новым статусом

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
| 400 | Ошибка валидации, заявка не найдена, нельзя редактировать (статус не DRAFT/WAITING_DOCUMENTS) |
| 401 | Нет JWT или невалидный |
| 403 | Неверный X-Internal-Secret от gateway |
| 500 | Внутренняя ошибка сервера |

---

## Структура пакетов

```
kz.bolashaq.applicationservice
├── ApplicationServiceApplication
├── config/
│   ├── SecurityConfig          — JWT фильтр-цепочка, все эндпоинты защищены
│   └── SwaggerConfig           — Bearer JWT в Swagger UI
├── controller/
│   └── ApplicationController   — /api/v1/applications/**
├── dto/
│   ├── ApiResponse             — { status, message }
│   ├── ApplicationResponse     — полная заявка (personal + education + preferences)
│   ├── ApplicationSummaryResponse — краткий ответ для списка /me
│   ├── PersonalDataRequest / PersonalDataResponse
│   ├── EducationRequest / EducationResponse
│   ├── PreferenceItem / PreferencesRequest / PreferenceResponse
├── entity/
│   ├── Application
│   ├── PersonalData
│   ├── Education
│   ├── Preference
│   └── enums/ApplicationStatus
├── exception/
│   └── GlobalExceptionHandler
├── repository/
│   ├── ApplicationRepository   — findByUserIdOrderByCreatedAtDesc, findByUserIdAndStatus
│   ├── PersonalDataRepository  — findByApplicationId
│   ├── EducationRepository     — findByApplicationId
│   └── PreferenceRepository    — findByApplicationId, deleteByApplicationId
├── security/
│   ├── JwtService              — extractAllClaims, isTokenValid
│   └── JwtAuthenticationFilter — gateway headers → principal=userId; JWT → principal=userId
└── service/
    └── ApplicationService      — вся бизнес-логика
```

---

## Ключевые технические решения

### Principal = userId (UUID)
В отличие от auth-service где principal = email, здесь principal = `userId (UUID как String)`.
Это позволяет сразу использовать `UUID.fromString(auth.getName())` без дополнительных запросов к БД.

### Связанные справочники
`universityId` и `programId` в preferences — это UUID из **catalog-service**. application-service их не валидирует (просто хранит). Валидация на стороне фронтенда или review-сервиса.

### Суммарный ИИН
`iin` хранится в двух местах:
- `personal_data.iin` — не хранится (есть в personal_data через отдельные поля, ИИН передаётся в personal запросе)
- `applications.iin` — дублируется при шаге `/personal` для быстрого поиска по ИИН в status-service без JOIN

### Preferences — полная замена
При каждом вызове `/preferences` старые приоритеты удаляются и вставляются новые. Это проще и надёжнее чем diff/merge.

### Подключение к БД (Supabase PgBouncer)
- **JPA запросы:** порт `6543` (Transaction mode) + `prepareThreshold=0` (отключает server-side prepared statements, обязательно для PgBouncer Transaction mode)
- **Liquibase:** порт `5432` (Session mode, нужен для advisory locks)
- HikariCP: `maximum-pool-size: 3`, `minimum-idle: 1`

---

## Swagger UI

`http://localhost:8084/swagger-ui.html`

Через gateway: `http://localhost:8080/swagger-ui.html` → выбрать **Application Service**
