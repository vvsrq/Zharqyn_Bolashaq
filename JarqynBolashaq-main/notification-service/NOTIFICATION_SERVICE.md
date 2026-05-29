# notification-service — Bolashaq

Микросервис уведомлений. Слушает события из Kafka и отправляет HTML-письма через Gmail SMTP.
**Не имеет REST API** — работает только через Kafka (event-driven).

---

## Стек

- **Spring Boot 3.4.3**, Java 21, Gradle
- **Spring Kafka** — два consumer'а (OTP и события заявок)
- **Spring Mail** — отправка HTML-писем через Gmail SMTP
- **Spring Data Redis** — дедупликация критичных событий (TTL 24ч)
- **Spring JDBC** — lookup email по `applicationId` когда его нет в payload
- **PostgreSQL** — только для чтения (SELECT user_email FROM applications)
- **Lombok**

---

## Порт

| Сервис | Порт |
|---|---|
| notification-service | **8082** |

> Порт используется только для health-check. Внешних HTTP-запросов сервис не принимает.

---

## Kafka топики

### 1. `notification-otp-topic` — OTP-коды
| Параметр | Значение |
|---|---|
| Group ID | `notification-group` |
| Concurrency | 3 |
| Auto-offset-reset | `earliest` |
| Retry при ошибке SMTP | Да (throws RuntimeException → Kafka retry) |

**Формат сообщения:**
```json
{
  "email": "user@example.com",
  "otpCode": "482910",
  "type": "REGISTRATION"
}
```

### 2. `application.events` — события заявок
| Параметр | Значение |
|---|---|
| Group ID | `notification-application-events` |
| Auto-offset-reset | `latest` |
| Retry при ошибке SMTP | Нет (warn + skip) |
| Битые сообщения | `ErrorHandlingDeserializer` — пропускает |

**Формат сообщения:**
```json
{
  "eventId": "uuid",
  "applicationId": "uuid",
  "eventType": "STATUS_CHANGED",
  "actorId": "uuid",
  "actorRole": "ADMIN",
  "fromStatus": "SUBMITTED",
  "toStatus": "UNDER_REVIEW",
  "comment": "Начали рассмотрение",
  "payload": {
    "userEmail": "user@example.com"
  },
  "occurredAt": "2026-05-07T10:00:00Z"
}
```

---

## Обрабатываемые типы событий

| Тип события | Письмо | Дедупликация |
|---|---|---|
| `SUBMITTED` | "Заявка получена" | ❌ |
| `FINAL_DECISION` | "Решение по заявке" (APPROVED / REJECTED) | ✅ по `eventId` (24ч) |
| `DOCUMENT_REJECTED` | "Документ требует исправления" | ❌ |
| `COMMENT_ADDED` (toStatus=WAITING_DOCUMENTS) | "Нужны документы" | ❌ |
| `STATUS_CHANGED` | "Статус заявки изменён" | ✅ только если toStatus=APPROVED/REJECTED |
| `RECOMMENDATION_GIVEN` | — (тихий no-op, только debug-лог) | ❌ |
| `AI_ANALYSIS_COMPLETED` | "AI-анализ завершён" с tier | ❌ |
| `CAREER_LINKED` | — (игнорируется) | ❌ |

---

## Email lookup (A.2)

Если в `payload.userEmail` нет email — сервис делает SQL-запрос:

```sql
SELECT user_email FROM applications WHERE id = ?
```

Это нужно для событий от `review-service` / `admin-service`, которые не всегда кладут email в payload.
При ошибке запроса (или если запись не найдена) — письмо пропускается с debug-логом.

---

## Дедупликация (A.3)

Для защиты от дублей при Kafka rebalance используется Redis SET NX:

```
KEY:   notif:dedup:{eventId}
VALUE: "1"
TTL:   24 часа
```

При недоступном Redis — дедупликация пропускается (лучше отправить дважды, чем потерять).

---

## Типы уведомлений и шаблоны

### OTP — REGISTRATION
**Тема:** `Активация аккаунта | Программа Болашак`
```
Добро пожаловать в систему Болашак!
Ваш код для активации аккаунта:

        4  8  2  9  1  0       ← синий цвет

Код действителен 5 минут. Никому его не сообщайте.
```

### OTP — PASSWORD_RESET
**Тема:** `Смена пароля | Программа Болашак`

### SUBMITTED
**Тема:** `Заявка получена | Программа Болашак`
```
Заявка получена
Ваша заявка на грант успешно отправлена и принята в обработку.
Мы напишем, как только статус изменится.
```

### FINAL_DECISION (APPROVED)
**Тема:** `Решение по заявке | Программа Болашак`
```
Поздравляем — заявка одобрена!
Ваша заявка одобрена. Дальнейшие шаги по оформлению гранта
мы пришлём отдельным письмом.
```

### FINAL_DECISION (REJECTED)
**Тема:** `Решение по заявке | Программа Болашак`
```
Решение по вашей заявке
По итогам рассмотрения вашей заявки принято решение: REJECTED.
Комментарий: <текст комментария>
```

### STATUS_CHANGED
**Тема:** `Статус заявки изменён | Программа Болашак`
```
Статус заявки изменён  (или "Заявка одобрена!" / "Заявка отклонена")
Статус вашей заявки изменён с SUBMITTED на UNDER_REVIEW.
Комментарий: <текст>
```

### AI_ANALYSIS_COMPLETED
**Тема:** `AI-анализ завершён | Программа Болашак`
```
AI-анализ завершён
Автоматический AI-анализ вашей заявки завершён.
Итоговая оценка системы: HIGH
Ревьюер ознакомится с результатами при рассмотрении заявки.
```

### DOCUMENT_REJECTED
**Тема:** `Документ требует исправления | Программа Болашак`

---

## Тестирование через Kafka CLI

Отправить тестовое событие `STATUS_CHANGED`:
```bash
echo '{"eventId":"770e8400-e29b-41d4-a716-446655440001","applicationId":"550e8400-e29b-41d4-a716-446655440001","eventType":"STATUS_CHANGED","fromStatus":"SUBMITTED","toStatus":"APPROVED","comment":"Одобрено","payload":{"userEmail":"your@email.com"},"occurredAt":"2026-05-07T10:00:00Z"}' \
  | docker exec -i jarqyn-bolashaq-kafka-1 kafka-console-producer \
      --bootstrap-server localhost:29092 \
      --topic application.events
```

Отправить то же `eventId` повторно — дубль должен быть пропущен:
```bash
# Второй раз с тем же eventId → в логах: "Дубликат события STATUS_CHANGED [...] — пропускаю"
echo '{"eventId":"770e8400-e29b-41d4-a716-446655440001",...}' | docker exec -i ...
```

Отправить `AI_ANALYSIS_COMPLETED`:
```bash
echo '{"eventId":"880e8400-e29b-41d4-a716-446655440001","applicationId":"550e8400-e29b-41d4-a716-446655440001","eventType":"AI_ANALYSIS_COMPLETED","payload":{"userEmail":"your@email.com","aiTier":"HIGH"},"occurredAt":"2026-05-07T10:00:00Z"}' \
  | docker exec -i jarqyn-bolashaq-kafka-1 kafka-console-producer \
      --bootstrap-server localhost:29092 \
      --topic application.events
```

Смотреть логи в реальном времени:
```bash
docker logs jarqyn-bolashaq-notification-service-1 -f 2>&1 | grep -E "(Письмо|Дубликат|WARN|ERROR)"
```

---

## Конфигурация (application.yml — ключевые части)

```yaml
spring:
  kafka:
    bootstrap-servers: localhost:9092
  mail:
    host: smtp.resend.com
    port: 587
    username: resend                           # литерал, требование Resend SMTP
    password: "${SPRING_MAIL_PASSWORD}"        # API key из Resend (re_...)
  datasource:
    url: jdbc:postgresql://...supabase.com:6543/postgres  # только для email lookup
  data:
    redis:
      host: ${SPRING_DATA_REDIS_HOST:localhost}
      port: ${SPRING_DATA_REDIS_PORT:6379}

app:
  mail:
    from: "${APP_MAIL_FROM}"                   # no-reply@<verified-domain> в Resend
```

---

## Обработка ошибок

| Ситуация | Поведение |
|---|---|
| SMTP недоступен (OTP) | `RuntimeException` → Kafka retry |
| SMTP недоступен (статус) | `WARN` лог + skip (не блокирует Kafka) |
| Битое/пустое сообщение в топике | `ErrorHandlingDeserializer` → skip |
| Redis недоступен | Дедупликация пропускается, письмо отправляется |
| applicationId не найден в БД | `DEBUG` лог + skip |

Email в логах **маскируется**: `ka***et@gmail.com`

---

## Структура пакетов

```
kz.bolashaq.notificationservice
├── NotificationServiceApplication
├── config/
│   └── ApplicationEventKafkaConfig  — consumer factory с ErrorHandlingDeserializer
├── dto/
│   ├── ApplicationEvent             — Kafka-сообщение заявок
│   ├── ApplicationEventType         — enum (вкл. CAREER_LINKED)
│   ├── NotificationEvent            — OTP-сообщение
│   └── NotificationType             — REGISTRATION | PASSWORD_RESET
├── kafka/
│   ├── ApplicationEventConsumer     — слушает application.events
│   └── KafkaConsumer                — слушает notification-otp-topic
└── service/
    ├── ApplicationLookupService     — SELECT user_email FROM applications WHERE id = ?
    ├── EmailService                 — все HTML-шаблоны писем
    └── IdempotencyService           — Redis SET NX дедупликация
```

---

## Зависимости при запуске

- **Kafka** — топики `notification-otp-topic`, `application.events`
- **Redis** — для дедупликации (опционально, graceful degradation)
- **PostgreSQL** — для email lookup по applicationId (опционально, graceful degradation)
- **Gmail SMTP** — для отправки писем
