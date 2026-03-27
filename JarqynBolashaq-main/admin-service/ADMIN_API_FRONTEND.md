# Admin API — Документация для фронтенд-разработчика

Все запросы идут через **gateway** на порт `8080`.
Прямой порт admin-service (`8087`) — только для локальной разработки/Swagger.

**Base URL:** `http://localhost:8080`

---

## Аутентификация

Все admin-эндпоинты требуют JWT-токен с ролью `ROLE_ADMIN`.
Токен передаётся в заголовке каждого запроса:

```
Authorization: Bearer <accessToken>
```

### Как получить токен

```
POST /api/v1/auth/login
Content-Type: application/json
```
```json
{
  "email": "admin@example.com",
  "password": "password123"
}
```

**Ответ:**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
  "refreshToken": "550e8400-e29b-41d4-a716-446655440000"
}
```

**Важно:**
- `accessToken` живёт **15 минут** — используй для запросов
- `refreshToken` живёт **7 дней** — используй для обновления access-токена
- Если получил `401` — обнови токен (см. ниже)

### Обновить access-токен

```
POST /api/v1/auth/refresh
Content-Type: application/json
```
```json
{
  "refreshToken": "550e8400-e29b-41d4-a716-446655440000"
}
```

**Ответ:** такой же как login — новая пара `{ accessToken, refreshToken }`

---

## Формат ошибок

Все ошибки возвращаются в одном формате:

```json
{
  "status": "error",
  "message": "Описание ошибки"
}
```

| HTTP-код | Когда |
|---|---|
| `400` | Невалидные данные, объект не найден |
| `401` | Нет токена или токен истёк |
| `403` | Токен есть, но нет роли `ROLE_ADMIN` |
| `500` | Внутренняя ошибка сервера |

---

## Реестр заявок

### GET /api/v1/admin/applications — Список заявок

Возвращает постраничный список заявок с фильтрацией.

**Заголовки:**
```
Authorization: Bearer <accessToken>
```

**Query-параметры:**

| Параметр | Тип | Обязателен | Описание |
|---|---|---|---|
| `search` | string | нет | Поиск по ФИО или ИИН |
| `status` | string | нет | Фильтр по статусу (см. список статусов) |
| `dateFrom` | string (YYYY-MM-DD) | нет | Дата создания от |
| `dateTo` | string (YYYY-MM-DD) | нет | Дата создания до |
| `page` | number | нет | Номер страницы, начиная с `0` (default: `0`) |
| `limit` | number | нет | Элементов на странице (default: `20`) |

**Примеры запросов:**

```
GET /api/v1/admin/applications
GET /api/v1/admin/applications?status=SUBMITTED
GET /api/v1/admin/applications?search=Алибек&page=0&limit=10
GET /api/v1/admin/applications?status=SUBMITTED&dateFrom=2026-01-01&dateTo=2026-03-31
```

**Ответ `200`:**
```json
{
  "content": [
    {
      "id": "7415f82f-3ab2-464d-bd16-98e569b7e87a",
      "applicantName": "Сейткали Алибек Нурланович",
      "iin": "030512550012",
      "entScore": 125,
      "createdAt": "2026-03-27T16:51:37",
      "status": "SUBMITTED"
    },
    {
      "id": "a1b2c3d4-0000-0000-0000-000000000001",
      "applicantName": null,
      "iin": null,
      "entScore": null,
      "createdAt": "2026-03-26T10:00:00",
      "status": "DRAFT"
    }
  ],
  "page": 0,
  "limit": 20,
  "totalElements": 142,
  "totalPages": 8
}
```

> `applicantName`, `iin`, `entScore` могут быть `null` — если абитуриент ещё не заполнил данные (черновик).

**Статусы заявки:**

| Статус | Описание |
|---|---|
| `DRAFT` | Черновик — абитуриент ещё заполняет |
| `SUBMITTED` | Подана финально |
| `ENT_VERIFIED` | ЕНТ результаты проверены |
| `UNDER_REVIEW` | На рассмотрении комиссии |
| `APPROVED` | Одобрена |
| `REJECTED` | Отклонена |
| `WAITING_DOCUMENTS` | Ожидание дополнительных документов |

---

### GET /api/v1/admin/applications/{id} — Детальная заявка

**Заголовки:**
```
Authorization: Bearer <accessToken>
```

**Пример запроса:**
```
GET /api/v1/admin/applications/7415f82f-3ab2-464d-bd16-98e569b7e87a
```

**Ответ `200`:**
```json
{
  "id": "7415f82f-3ab2-464d-bd16-98e569b7e87a",
  "userId": "c9b1d2e3-0000-0000-0000-000000000001",
  "userEmail": "alibek@example.com",
  "iin": "030512550012",
  "status": "SUBMITTED",
  "currentStep": "SUBMITTED",
  "submittedAt": "2026-03-27T18:00:00",
  "comment": null,
  "createdAt": "2026-03-27T16:51:37",
  "updatedAt": "2026-03-27T18:00:05",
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
    "schoolName": "Назарбаев Интеллектуальная Школа",
    "graduationYear": 2021,
    "gpa": 4.80,
    "entScore": 125,
    "entCertificateNum": "ENT-2021-004567",
    "entProfile": "Математика"
  },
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

> `personalData`, `education` могут быть `null` если шаги не заполнены.
> `preferences` — пустой массив `[]` если направления не выбраны.

**Ошибка — заявка не найдена `400`:**
```json
{
  "status": "error",
  "message": "Заявка не найдена: 7415f82f-3ab2-464d-bd16-98e569b7e87a"
}
```

---

### PATCH /api/v1/admin/applications/{id}/status — Изменить статус

**Заголовки:**
```
Authorization: Bearer <accessToken>
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "status": "UNDER_REVIEW"
}
```

**Ответ `200`:**
```json
{
  "status": "ok",
  "message": "Статус заявки обновлён."
}
```

**Примеры смены статуса:**

```json
{ "status": "UNDER_REVIEW" }
{ "status": "APPROVED" }
{ "status": "REJECTED" }
{ "status": "WAITING_DOCUMENTS" }
{ "status": "ENT_VERIFIED" }
```

---

### POST /api/v1/admin/applications/{id}/comment — Добавить комментарий

Комментарий видит абитуриент в своей заявке. Повторный вызов **перезаписывает** предыдущий комментарий.

**Заголовки:**
```
Authorization: Bearer <accessToken>
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "comment": "Требуется дополнительная проверка сертификата ЕНТ. Обратитесь в приёмную комиссию до 1 апреля."
}
```

**Ответ `200`:**
```json
{
  "status": "ok",
  "message": "Комментарий добавлен."
}
```

**Ошибка — пустой комментарий `400`:**
```json
{
  "status": "error",
  "message": "Комментарий не может быть пустым"
}
```

---

## Управление пользователями

### POST /api/v1/admin/users/role — Выдать роль пользователю

После выдачи роли **refresh-токены пользователя инвалидируются** — при следующем входе он получит JWT с новой ролью автоматически.

**Заголовки:**
```
Authorization: Bearer <accessToken>
Content-Type: application/json
```

**Тело запроса:**
```json
{
  "email": "newadmin@example.com",
  "roleName": "ROLE_ADMIN"
}
```

**Доступные роли:**
- `ROLE_ADMIN` — права администратора
- `ROLE_USER` — обычный пользователь (выдаётся автоматически при регистрации)

**Ответ `200`:**
```json
{
  "status": "ok",
  "message": "Роль ROLE_ADMIN выдана пользователю newadmin@example.com"
}
```

**Возможные ошибки `400`:**
```json
{ "status": "error", "message": "Пользователь не найден: ghost@example.com" }
{ "status": "error", "message": "Роль не найдена: ROLE_SUPERUSER" }
{ "status": "error", "message": "Пользователь уже имеет роль: ROLE_ADMIN" }
```

---

## Swagger UI

Интерактивная документация всех сервисов:

```
http://localhost:8080/swagger-ui.html
```

Выбери **Admin Service** в выпадающем списке вверху справа.
Нажми **Authorize** → вставь токен → тестируй прямо в браузере.

---

## Типичный флоу работы с заявками

```
1. Логин → получить accessToken
   POST /api/v1/auth/login

2. Открыть реестр (поданные заявки)
   GET /api/v1/admin/applications?status=SUBMITTED

3. Открыть конкретную заявку
   GET /api/v1/admin/applications/{id}

4. Поставить статус "На рассмотрении"
   PATCH /api/v1/admin/applications/{id}/status
   { "status": "UNDER_REVIEW" }

5a. Одобрить
    PATCH /api/v1/admin/applications/{id}/status
    { "status": "APPROVED" }

5б. Запросить документы + написать что нужно
    PATCH /api/v1/admin/applications/{id}/status
    { "status": "WAITING_DOCUMENTS" }
    POST /api/v1/admin/applications/{id}/comment
    { "comment": "Загрузите справку о составе семьи." }

5в. Отклонить
    PATCH /api/v1/admin/applications/{id}/status
    { "status": "REJECTED" }
    POST /api/v1/admin/applications/{id}/comment
    { "comment": "Балл ЕНТ ниже минимального порога." }
```
