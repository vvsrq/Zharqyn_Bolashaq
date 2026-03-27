# auth-service — Bolashaq

Микросервис аутентификации и управления пользователями.
Отвечает за регистрацию, вход, JWT-токены, профиль и смену пароля.

---

## Стек

- **Spring Boot 3.4.3**, Java 21, Gradle
- **Spring Security** + JWT (JJWT 0.12.5, алгоритм HS256)
- **Spring Data JPA** + PostgreSQL (Supabase)
- **Redis** — хранение OTP, pending users, refresh-токенов, кэш профиля
- **Kafka** — публикация событий для notification-service
- **gRPC server** (порт 9091) — валидация токенов для gateway
- **Liquibase** — миграции БД
- **SpringDoc OpenAPI 2.8.5** — Swagger UI
- **Google OAuth2** — вход через Google аккаунт

---

## Порты

| Протокол | Порт |
|---|---|
| HTTP (REST) | **8081** |
| gRPC | **9091** |

---

## База данных (Supabase PostgreSQL)

### Таблица `users`
| Колонка | Тип | Описание |
|---|---|---|
| id | UUID PK | Идентификатор |
| email | VARCHAR(255) UNIQUE | Email пользователя |
| password_hash | VARCHAR(255) | BCrypt хэш пароля (null для Google) |
| provider | VARCHAR(50) | `LOCAL` или `GOOGLE` |
| first_name | VARCHAR(100) | Имя |
| last_name | VARCHAR(100) | Фамилия |
| patronymic | VARCHAR(100) | Отчество (опционально) |
| iin | VARCHAR(12) UNIQUE | ИИН (12 цифр) |
| is_active | BOOLEAN | `false` до верификации OTP |
| created_at | TIMESTAMP | Дата регистрации |

### Таблица `roles`
| Колонка | Тип |
|---|---|
| id | SERIAL PK |
| name | VARCHAR(50) UNIQUE |

Предзаполнено: `ROLE_USER`, `ROLE_ADMIN`

### Таблица `user_roles`
Many-to-Many: `user_id` → `role_id`

---

## Redis — ключи и TTL

| Ключ | TTL | Назначение |
|---|---|---|
| `pending_user:{email}` | 5 мин | Временный пользователь до OTP-верификации |
| `otp_cooldown:{email}` | 1 мин | Защита от спама — не даёт слать OTP часто |
| `refresh_token:{token}` | 7 дней | Хранение refresh-токена |
| `change_pass_otp:{email}` | 5 мин | OTP для смены пароля |
| `userProfile:{email}` | 60 мин | Кэш профиля (`@Cacheable`) |

---

## JWT-токены

- **Access token**: живёт **15 минут**
- **Refresh token**: UUID, живёт **7 дней** (хранится в Redis)
- Алгоритм: **HS256**
- Claims: `sub` (email), `id` (UUID), `roles` (список)

---

## API Endpoints

### Аутентификация — `/api/v1/auth`  *(без JWT)*

#### `POST /api/v1/auth/register`
Регистрация. Отправляет OTP на email.

**Тело запроса:**
```json
{
  "email": "user@example.com",
  "password": "password123",
  "firstName": "Алибек",
  "lastName": "Сейткали",
  "patronymic": "Нурланович",
  "iin": "030512550012"
}
```
**Ответ `200`:**
```json
{
  "status": "ok",
  "message": "Пожалуйста подтвердите аккаунт! Код отправлен на почту."
}
```

---

#### `POST /api/v1/auth/verify-otp?email=...&otpCode=...`
Подтверждение email по OTP-коду. Активирует аккаунт.

**Query params:**
- `email=user@example.com`
- `otpCode=482910`

**Ответ `200`:**
```json
{
  "status": "ok",
  "message": "Аккаунт успешно активирован!"
}
```

---

#### `POST /api/v1/auth/login`
Вход по email и паролю.

**Тело запроса:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```
**Ответ `200`:**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
  "refreshToken": "550e8400-e29b-41d4-a716-446655440000"
}
```

---

#### `POST /api/v1/auth/refresh`
Обновление access-токена по refresh-токену.

**Тело запроса:**
```json
{
  "refreshToken": "550e8400-e29b-41d4-a716-446655440000"
}
```
**Ответ `200`:** (аналогично login — новая пара токенов)

---

#### `POST /api/v1/auth/google`
Вход через Google.

**Тело запроса:**
```json
{
  "idToken": "google_id_token_here"
}
```
**Ответ `200`:** (аналогично login — пара токенов)

---

#### `POST /api/v1/auth/logout`
Выход — инвалидирует refresh-токен в Redis.

**Тело запроса:**
```json
{
  "refreshToken": "550e8400-e29b-41d4-a716-446655440000"
}
```
**Ответ `200`:**
```json
{
  "status": "ok",
  "message": "Вы успешно вышли из системы."
}
```

---

### Профиль пользователя — `/api/v1/users`  *(требует JWT)*

> Все запросы требуют заголовок: `Authorization: Bearer <accessToken>`

#### `GET /api/v1/users/me`
Получить профиль текущего пользователя.

**Ответ `200`:**
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "firstName": "Алибек",
  "lastName": "Сейткали",
  "iin": "030512550012"
}
```

---

#### `POST /api/v1/users/password/request-otp`
Запросить OTP для смены пароля (отправляет на email пользователя).

**Ответ `200`:**
```json
{
  "status": "ok",
  "message": "Код для смены пароля отправлен на почту."
}
```

---

#### `POST /api/v1/users/password/confirm`
Подтвердить смену пароля с OTP-кодом.

**Тело запроса:**
```json
{
  "otpCode": "374829",
  "newPassword": "newpassword456"
}
```
**Ответ `200`:**
```json
{
  "status": "ok",
  "message": "Пароль успешно изменен!"
}
```

---

## Ошибки (общий формат)

```json
{
  "status": "error",
  "message": "Email уже зарегистрирован!"
}
```

| HTTP код | Когда |
|---|---|
| 400 | Ошибка валидации, дубликат email/ИИН, неверный OTP |
| 401 | Отсутствует или невалидный JWT |
| 500 | Внутренняя ошибка |

---

## Структура пакетов

```
kz.bolashaq.authservice
├── AuthServiceApplication         (@EnableCaching)
├── aop/LoggingAspect              — логирует методы дольше 500ms
├── config/
│   ├── SecurityConfig             — фильтр-цепочка Spring Security
│   ├── RedisConfig                — TTL 60 мин, JSON сериализация
│   ├── GoogleAuthConfig           — GoogleIdTokenVerifier
│   └── SwaggerConfig              — Bearer JWT в Swagger
├── controller/
│   ├── AuthController             — /api/v1/auth/**
│   └── UserController             — /api/v1/users/**
├── dto/                           — RegisterRequest, LoginRequest, AuthResponse и др.
├── entity/User, Role, AuthProvider
├── exception/GlobalExceptionHandler
├── grpc/AuthGrpcService           — ValidateToken для gateway
├── repository/UserRepository, RoleRepository
├── security/JwtService, JwtAuthenticationFilter
└── service/AuthService            — вся бизнес-логика
```

---

## Swagger UI

`http://localhost:8081/swagger-ui.html`
