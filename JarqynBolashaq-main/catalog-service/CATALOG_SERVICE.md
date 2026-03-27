    # catalog-service — Bolashaq

Микросервис каталога грантовых программ и вузов Казахстана (проект **Жаркын Болашак**).
Предоставляет публичный API для просмотра программ с фильтрацией и пагинацией.
**Данные только для чтения** — JWT не требуется.

---

## Стек

- **Spring Boot 3.4.3**, Java 21, Gradle
- **Spring Data JPA** + Hibernate (PostgreSQL)
- **Liquibase** — миграции БД
- **SpringDoc OpenAPI 2.8.5** — Swagger UI
- **Lombok**
- Без Redis, Kafka, gRPC, Spring Security

---

## Порт

| Сервис | Порт |
|---|---|
| catalog-service | **8083** |

Через gateway все запросы `/api/v1/catalog/**` → `localhost:8083`.
Маршрут **публичный** — добавлен в `RouteValidator.openApiEndpoints` в gateway.

---

## База данных (Supabase PostgreSQL — общая с auth-service)

### Таблица `universities`
| Колонка | Тип | Описание |
|---|---|---|
| id | UUID PK | `gen_random_uuid()` |
| name | VARCHAR(255) | Название вуза |
| city | VARCHAR(100) | Город |
| region | VARCHAR(100) | Регион / область |

### Таблица `programs`
| Колонка | Тип | Описание |
|---|---|---|
| id | UUID PK | `gen_random_uuid()` |
| university_id | UUID FK | → universities.id ON DELETE CASCADE |
| program_code | VARCHAR(20) | Код программы (напр. `B057`) |
| program_name | VARCHAR(255) | Название программы |
| degree | VARCHAR(50) | `Бакалавриат` / `Магистратура` |
| duration | VARCHAR(20) | Срок обучения (напр. `4 года`) |
| languages | VARCHAR(50) | Языки через запятую: `KZ,RU,EN` |
| grant_count | INTEGER | Количество грантов |
| passing_score | INTEGER | Проходной балл |
| ent_profile | VARCHAR(100) | Профильный предмет ЕНТ (напр. `Математика`) |

**Индексы:** `university_id`, `passing_score`, `ent_profile`

---

## Liquibase

| Changeset | Файл | Действие |
|---|---|---|
| `catalog:1` | `v1_create_catalog_tables.sql` | Создаёт `universities` и `programs` с `ent_profile` |
| `catalog:2` | `v2_drop_ent_profile.sql` | Временно удалял `ent_profile` (ошибочно) |
| `catalog:3` | `v3_add_ent_profile.sql` | Возвращает `ent_profile` и индекс |

> Changeset IDs не конфликтуют с auth-service (`developer:1`) — разные авторы.

---

## API Endpoints

Все эндпоинты с префиксом `/api/v1/catalog`

### `GET /api/v1/catalog/programs`
Список программ с фильтрацией и пагинацией.

**Query параметры:**
| Параметр | Обязателен | Описание |
|---|---|---|
| `search` | нет | Поиск по названию программы, коду или названию вуза |
| `region` | нет | Фильтр по региону (напр. `Алматы`) |
| `entProfile` | нет | Профильный предмет ЕНТ (напр. `Математика`) |
| `minScore` | нет | Минимальный проходной балл |
| `page` | нет | Страница (default: `0`) |
| `limit` | нет | Размер страницы (default: `20`) |

**Примеры запросов:**
```
GET /api/v1/catalog/programs
GET /api/v1/catalog/programs?search=информационные
GET /api/v1/catalog/programs?region=Алматы&minScore=80
GET /api/v1/catalog/programs?entProfile=Математика
GET /api/v1/catalog/programs?region=Астана&entProfile=Физика&minScore=90&page=0&limit=10
```

**Ответ `200`:**
```json
{
  "content": [
    {
      "id": "aaaa0001-0000-0000-0000-000000000001",
      "universityId": "11111111-1111-1111-1111-111111111111",
      "universityName": "КазНУ им. аль-Фараби",
      "city": "Алматы",
      "programCode": "B057",
      "programName": "Информационные технологии",
      "degree": "Бакалавриат",
      "duration": "4 года",
      "regions": "Алматы",
      "language": ["KZ", "RU"],
      "grantCount": 150,
      "passingScore": 85
    }
  ],
  "page": 0,
  "limit": 20,
  "totalElements": 15,
  "totalPages": 1
}
```

---

### `GET /api/v1/catalog/programs/{id}`
Одна программа по UUID.

**Пример:**
```
GET /api/v1/catalog/programs/aaaa0001-0000-0000-0000-000000000001
```

**Ответ `200`:** (та же структура что и один элемент content выше)

**Ответ `400` если не найдено:**
```json
{
  "status": "error",
  "message": "Программа не найдена: aaaa0001-..."
}
```

---

### `GET /api/v1/catalog/regions`
Все уникальные регионы (отсортированы).

```
GET /api/v1/catalog/regions
```

**Ответ `200`:**
```json
["Алматы", "Астана", "Карагандинская", "Шымкент"]
```

---

### `GET /api/v1/catalog/universities`
Список всех вузов. Опционально — фильтр по региону.

```
GET /api/v1/catalog/universities
GET /api/v1/catalog/universities?region=Алматы
```

**Ответ `200`:**
```json
[
  {
    "id": "11111111-1111-1111-1111-111111111111",
    "name": "КазНУ им. аль-Фараби",
    "city": "Алматы",
    "region": "Алматы"
  },
  {
    "id": "22222222-2222-2222-2222-222222222222",
    "name": "КБТУ",
    "city": "Алматы",
    "region": "Алматы"
  }
]
```

---

### `GET /api/v1/catalog/filters`
Все доступные значения для фильтров — для фронтенда, чтобы не хардкодить.

```
GET /api/v1/catalog/filters
```

**Ответ `200`:**
```json
{
  "regions": ["Алматы", "Астана", "Шымкент"],
  "degrees": ["Бакалавриат", "Магистратура"],
  "languages": ["EN", "KZ", "RU"],
  "entProfiles": ["Математика", "Физика", "Химия", "История", "География"],
  "minScore": 50,
  "maxScore": 125
}
```

---

## Структура пакетов

```
kz.bolashaq.catalogservice
├── CatalogServiceApplication
├── config/SwaggerConfig
├── controller/CatalogController      — все 5 эндпоинтов
├── dto/
│   ├── ProgramResponse               — ответ по программе
│   ├── UniversityResponse            — ответ по вузу
│   ├── FiltersResponse               — доступные фильтры
│   └── PagedResponse<T>              — пагинированный ответ
├── entity/
│   ├── University
│   ├── Program                       — @NamedEntityGraph("program-with-university")
│   └── converter/StringListConverter — List<String> ↔ "KZ,RU"
├── exception/GlobalExceptionHandler
├── repository/
│   ├── UniversityRepository          — findDistinctRegions, findByRegionIgnoreCase
│   └── ProgramRepository             — @EntityGraph, JPQL запросы для фильтров
├── service/CatalogService            — @Transactional(readOnly = true)
└── spec/ProgramSpecification         — JPA Criteria API динамические фильтры
```

---

## Ключевые технические решения

### Хранение языков
`languages` в БД хранится как `"KZ,RU,EN"` (VARCHAR).
`StringListConverter` конвертирует в `List<String>` при чтении.

### Защита от N+1
`@NamedEntityGraph("program-with-university")` на entity `Program` +
`@EntityGraph` в репозитории при `findAll(Specification, Pageable)` — university загружается одним JOIN, без доп. запросов.

### Динамическая фильтрация
`ProgramSpecification.build(...)` — JPA Criteria API.
JOIN к `universities` создаётся **только если** нужен `search` или `region` (не создаётся лишних join'ов).

### Транзакции
`CatalogService` помечен `@Transactional(readOnly = true)` — все запросы read-only, hibernate не делает dirty-check.

---

## Swagger UI

- Прямо: `http://localhost:8083/swagger-ui.html`
- Через gateway: `http://localhost:8080/swagger-ui.html` → выбрать **Catalog Service**
