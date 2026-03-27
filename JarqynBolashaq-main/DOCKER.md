# Docker Setup

## Что подготовить

енв

## Запуск всего стека

```bash
docker compose up --build -d
```

## Остановка

```bash
docker compose down
```

Если нужно удалить тома Redis и Kafka:

```bash
docker compose down -v
```

## Основные адреса

- Gateway: `http://localhost:8080`
- Swagger через gateway: `http://localhost:8080/swagger-ui.html`
- Auth Service: `http://localhost:8081/swagger-ui.html`
- Catalog Service: `http://localhost:8083/swagger-ui.html`
- Application Service: `http://localhost:8084/swagger-ui.html`
- Document Service: `http://localhost:8085/swagger-ui.html`
- Status Service: `http://localhost:8086/swagger-ui.html`
- Admin Service: `http://localhost:8087/swagger-ui.html`
- Review Service: `http://localhost:8088/swagger-ui.html`

## Что поднимается

- `gateway-ms`
- `auth-service`
- `notification-service`
- `catalog-service`
- `application-service`
- `document-service`
- `status-service`
- `admin-service`
- `review-service`
- `redis`
- `kafka`
