# notification-service — Bolashaq

Микросервис уведомлений. Слушает события из Kafka и отправляет HTML-письма через Gmail SMTP.
**Не имеет REST API** — работает только через Kafka (event-driven).

---

## Стек

- **Spring Boot 3.4.3**, Java 21, Gradle
- **Spring Kafka** — консьюмер событий
- **Spring Mail** — отправка email через Gmail SMTP
- **Lombok**
- Без БД, без Redis, без Security, без REST контроллеров

---

## Порт

| Сервис | Порт |
|---|---|
| notification-service | **8082** |

> Порт используется только для health-check. Внешних HTTP-запросов сервис не принимает.

---

## Как это работает

```
auth-service
    │
    │  KafkaTemplate.send("notification-otp-topic", event)
    ▼
Kafka (localhost:9092)
    │
    │  topic: notification-otp-topic
    ▼
notification-service (KafkaConsumer)
    │
    │  consumeOtpEvent(NotificationEvent)
    ▼
EmailService.sendOtpEmail(...)
    │
    └─► Gmail SMTP → Письмо на email пользователя
```

---

## Kafka

| Параметр | Значение |
|---|---|
| Topic | `notification-otp-topic` |
| Group ID | `notification-group` |
| Concurrency | 3 параллельных консьюмера |
| Auto-offset-reset | `earliest` |
| Десериализатор | `JsonDeserializer` |

---

## Структура Kafka-события (NotificationEvent)

```json
{
  "email": "user@example.com",
  "otpCode": "482910",
  "type": "REGISTRATION"
}
```

| Поле | Тип | Описание |
|---|---|---|
| `email` | String | Получатель письма |
| `otpCode` | String | 6-значный OTP-код |
| `type` | Enum | `REGISTRATION` или `PASSWORD_RESET` |

---

## Типы уведомлений

### REGISTRATION
- **Тема:** `Активация аккаунта | Программа Болашак`
- **Содержание:** Код для подтверждения регистрации

### PASSWORD_RESET
- **Тема:** `Смена пароля | Программа Болашак`
- **Содержание:** Код для подтверждения смены пароля

---

## Email шаблон (HTML)

Письмо отправляется в HTML-формате:
```
┌─────────────────────────────────────┐
│   Добро пожаловать в систему Болашак│
│                                     │
│   Ваш код для активации аккаунта:   │
│                                     │
│         4  8  2  9  1  0            │  ← синий цвет, крупный шрифт
│                                     │
│  Код действителен 5 минут.          │
│  Никому его не сообщайте.           │
└─────────────────────────────────────┘
```

---

## Конфигурация (application.yml)

```yaml
server:
  port: 8082

spring:
  kafka:
    bootstrap-servers: localhost:9092
    consumer:
      group-id: notification-group
      auto-offset-reset: earliest

  mail:
    host: smtp.gmail.com
    port: 587
    username: parkerethan954@gmail.com
    properties:
      mail.smtp.auth: true
      mail.smtp.starttls.enable: true
```

---

## Обработка ошибок

- Если отправка письма не удалась — выбрасывается `RuntimeException`
- Kafka автоматически делает **retry** (повторную попытку)
- Email в логах **маскируется**: `us***er@gmail.com` — для защиты персональных данных

---

## Структура пакетов

```
kz.bolashaq.notificationservice
├── NotificationServiceApplication
├── dto/
│   ├── NotificationEvent    — структура Kafka-сообщения
│   └── NotificationType     — enum: REGISTRATION, PASSWORD_RESET
├── kafka/KafkaConsumer      — слушает notification-otp-topic
└── service/EmailService     — формирует и отправляет HTML-письма
```

---

## Зависимости при запуске

Для работы сервиса необходимо чтобы был запущен:
- **Kafka** (docker-compose) — порт 9092

auth-service должен быть запущен для того чтобы события генерировались, но notification-service от него **не зависит напрямую**.

---

## Запуск через Docker Compose

Kafka и Redis поднимаются через `docker-compose.yml` в корне проекта:

```bash
docker-compose up -d
```

После этого запускай notification-service.
