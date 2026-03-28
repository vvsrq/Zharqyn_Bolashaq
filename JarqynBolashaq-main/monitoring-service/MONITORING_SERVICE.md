# document-service — Жаркын Болашак

Микросервис управления документами заявок абитуриентов.
Отвечает за загрузку, просмотр и удаление документов привязанных к заявке.

> Сервис **не загружает** файлы на сервер. Он хранит только метаданные (тип, имя файла, URL).
> Реальные файлы загружаются отдельно на хранилище (Supabase Storage / S3 / и т.д.), а URL передаётся в этот сервис.

---

## Стек

- **Spring Boot 3.4.3**, Java 21, Gradle
- **Spring Security** + JWT (JJWT 0.12.5, HS256)
- **Spring Data JPA** + PostgreSQL (Supabase, общая БД)
- **Liquibase** — создаёт и управляет таблицей `documents`
- **SpringDoc OpenAPI 2.8.5** — Swagger UI

---

## Порт

| Сервис | Порт |
|---|---|
| document-service | **8085** |

Через gateway: `/api/v1/applications/*/documents` и `/api/v1/applications/*/documents/**` → `localhost:8085`

> Gateway роутит маршрут documents **раньше** чем application-service, так как он более специфичный.

---

## База данных (Supabase PostgreSQL — общая)

Этот сервис **владеет** миграцией для таблицы `documents`.
Таблица `applications` принадлежит application-service — document-service только читает её для проверки владельца.

### Таблица `documents`
| Колонка | Тип | Описание |
|---|---|---|
| id | UUID PK | `gen_random_uuid()` |
| application_id | UUID NOT NULL FK | → applications.id ON DELETE CASCADE |
| type | VARCHAR(50) NOT NULL | Тип документа (enum) |
| file_name | VARCHAR(255) NOT NULL | Оригинальное имя файла |
| url | VARCHAR(1000) NOT NULL | URL файла в хранилище |
| uploaded_at | TIMESTAMP NOT NULL | Дата загрузки, default NOW() |

**Индекс:** `application_id`

### Таблица `applications` (только чтение)
Document-service читает эту таблицу для:
1. Проверки что заявка существует
2. Проверки что пользователь является владельцем (`user_id = текущий userId`)
3. Проверки что статус заявки позволяет добавлять/удалять документы (`DRAFT` или `WAITING_DOCUMENTS`)

Entity `Application` в этом сервисе — минимальная проекция (только `id`, `userId`, `status`).
Схему этой таблицы **не трогает**, Liquibase миграций для неё нет.

---

## Типы документов (enum `DocumentType`)

| Тип | Описание |
|---|---|
| `ID_CARD` | Удостоверение личности |
| `CERTIFICATE` | Аттестат о среднем образовании |
| `ENT_RESULT` | Сертификат ЕНТ |
| `TRANSCRIPT` | Транскрипт / диплом |
| `OTHER` | Прочие документы |

---

## Авторизация

**Через gateway (production):** заголовки `X-User-Id`, `X-User-Email`, `X-User-Roles`, `X-Internal-Secret`.
**Напрямую (dev/Swagger):** `Authorization: Bearer <JWT>`.

`principal.getName()` → **userId (UUID как String)**.

Все эндпоинты требуют JWT.

---

## Логика доступа к документам

Перед каждой операцией сервис проверяет:
1. Заявка с `applicationId` существует → иначе 400
2. `application.userId == текущий userId` → иначе 400 "Нет доступа"
3. Для добавления и удаления: `application.status` должен быть `DRAFT` или `WAITING_DOCUMENTS` → иначе 400

Получение списка документов (`GET`) доступно при **любом** статусе заявки.

---

## API Endpoints

Префикс: `/api/v1/applications/{applicationId}/documents`

### `POST /api/v1/applications/{applicationId}/documents`
Добавить документ к заявке.

**Тело:**
```json
{
  "type": "CERTIFICATE",
  "fileName": "attestat_2021.pdf",
  "url": "https://storage.example.com/files/user123/attestat.pdf"
}
```

> `url` — это ссылка на файл в облачном хранилище. Сервис не проверяет доступность ссылки, просто сохраняет строку.

**Ответ `201`:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "type": "CERTIFICATE",
  "fileName": "attestat_2021.pdf",
  "url": "https://storage.example.com/files/user123/attestat.pdf",
  "uploadedAt": "2026-03-27T17:00:00"
}
```

---

### `GET /api/v1/applications/{applicationId}/documents`
Список всех документов заявки, отсортированных по дате загрузки DESC.

**Ответ `200`:**
```json
[
  {
    "id": "uuid",
    "type": "CERTIFICATE",
    "fileName": "attestat_2021.pdf",
    "url": "https://...",
    "uploadedAt": "2026-03-27T17:00:00"
  },
  {
    "id": "uuid",
    "type": "ID_CARD",
    "fileName": "id_card.pdf",
    "url": "https://...",
    "uploadedAt": "2026-03-27T16:50:00"
  }
]
```

---

### `DELETE /api/v1/applications/{applicationId}/documents/{documentId}`
Удалить документ из заявки.

**Ответ `200`:**
```json
{
  "status": "ok",
  "message": "Документ удалён"
}
```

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
| 400 | Заявка не найдена, нет доступа, статус заявки не позволяет операцию, документ не найден |
| 401 | Нет JWT или невалидный |
| 403 | Неверный X-Internal-Secret от gateway |
| 500 | Внутренняя ошибка сервера |

---

## Структура пакетов

```
kz.bolashaq.monitoringservice
├── DocumentServiceApplication
├── config/
│   ├── SecurityConfig          — JWT фильтр-цепочка, все эндпоинты защищены
│   └── SwaggerConfig           — Bearer JWT в Swagger UI
├── controller/
│   └── DocumentController      — /api/v1/applications/{applicationId}/documents/**
├── dto/
│   ├── ApiResponse             — { status, message }
│   ├── DocumentUploadRequest   — type, fileName, url
│   └── DocumentResponse        — id, type, fileName, url, uploadedAt
├── entity/
│   ├── Application             — минимальная проекция (id, userId, status), только чтение
│   ├── Document                — полная entity, владеет таблицей
│   └── enums/DocumentType
├── exception/
│   └── GlobalExceptionHandler
├── repository/
│   ├── ApplicationRepository   — findById (только чтение)
│   └── DocumentRepository      — findByApplicationIdOrderByUploadedAtDesc,
│                                  findByIdAndApplicationId
├── security/
│   ├── JwtService              — extractAllClaims, isTokenValid
│   └── JwtAuthenticationFilter — gateway headers → principal=userId; JWT → principal=userId
└── service/
    └── DocumentService         — вся бизнес-логика
```

---

## Ключевые технические решения

### Нет реальной загрузки файлов
Сервис хранит только URL. Предполагаемый flow на фронтенде:
1. Пользователь выбирает файл
2. Фронт загружает файл напрямую в Supabase Storage (или S3) через presigned URL
3. Хранилище возвращает публичный URL файла
4. Фронт вызывает `POST /documents` с этим URL
5. document-service сохраняет метаданные

### Document не связан через @ManyToOne с Application
В entity `Document` поле `applicationId` хранится как простой `UUID` (не `@ManyToOne`).
Это сделано намеренно — документы и заявки принадлежат разным сервисам, прямой JPA связи нет.
Для проверки владельца делается отдельный запрос `applicationRepository.findById(applicationId)`.

### Подключение к БД (Supabase PgBouncer)
- **JPA запросы:** порт `6543` (Transaction mode) + `prepareThreshold=0`
- **Liquibase:** порт `5432` (Session mode)
- HikariCP: `maximum-pool-size: 3`, `minimum-idle: 1`

---

## Порядок запуска

**document-service должен запускаться ПОСЛЕ application-service.**

Причина: Liquibase migration создаёт таблицу `documents` с FK → `applications(id)`.
Если `applications` таблица ещё не существует — миграция упадёт с ошибкой.

---

## Swagger UI

`http://localhost:8085/swagger-ui.html`

Через gateway: `http://localhost:8080/swagger-ui.html` → выбрать **Document Service**
