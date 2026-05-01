# Доступы команды к prod

Сервер: `jarqyn-prod`, IP в tailnet `100.114.47.98`, публичный IP `178.105.41.20`.

Постгрес/MinIO/Redis/RabbitMQ закрыты от публичного интернета.
Доступ только через Tailscale.

## Шаги для нового члена команды

### 1. Tailscale

1. Установи Tailscale: https://tailscale.com/download
2. Войди в тот же tailnet (через Google/GitHub) — admin (`@vvsrq`) добавит тебя
3. После входа на ноуте появится приватный IP `100.x.x.x`
4. Проверь: `tailscale status` — должна быть видна `jarqyn-prod`

### 2. SSH (если нужен серверный доступ)

```bash
# Дай админу свой публичный SSH ключ:
cat ~/.ssh/id_ed25519.pub          # или id_rsa.pub
# Админ добавит на сервер. После — заходи:
ssh deploy@100.114.47.98
```

### 3. Postgres

После того как ты в tailnet:

```bash
# psql напрямую (порт 5432 слушает только на tailscale0):
psql -h 100.114.47.98 -U dev_<твой_ник> -d jarqyn

# DataGrip / DBeaver / TablePlus:
#   Host: 100.114.47.98
#   Port: 5432
#   User: dev_<твой_ник>  (создаст админ — read-only по умолчанию)
#   DB:   jarqyn
```

Админ создаёт читай-юзера так (на сервере):
```bash
ssh deploy@100.114.47.98
docker exec -it jarqyn-bolashaq-postgres-1 psql -U jarqyn -d jarqyn <<EOF
CREATE USER dev_alice WITH PASSWORD 'случайный-сильный-пароль';
GRANT CONNECT ON DATABASE jarqyn TO dev_alice;
GRANT USAGE ON SCHEMA public TO dev_alice;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO dev_alice;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT ON TABLES TO dev_alice;
EOF
```

Если кому-то нужен write — `GRANT INSERT, UPDATE, DELETE` точечно.
Никто не должен иметь пароля `jarqyn` (главного owner-а).

### 4. RabbitMQ Management UI

```
http://100.114.47.98:15672
логин/пароль: из ~/jarqyn/.env на сервере (RABBITMQ_USER/PASSWORD)
```
Админ может выдать read-only тег отдельно.

### 5. MinIO Console

```
http://100.114.47.98:9001
логин/пароль: из ~/jarqyn/.env (MINIO_ROOT_USER/PASSWORD)
```

### 6. Swagger / API docs

Swagger UI на проде **закрыт от публики** (404 на `https://api.sdn-solutions.com/swagger-ui.html`).
Доступ только через Tailscale:

```
http://100.114.47.98:8080/swagger-ui.html
```

Там же `/v3/api-docs/<service>` для всех 9 java-сервисов.

### 7. Production логи

```bash
ssh deploy@100.114.47.98
cd ~/jarqyn
docker compose -f docker-compose.yml -f docker-compose.prod.yml logs -f <service-name>
```

## Что НЕ делать

- ❌ Не share-ить пароль `jarqyn` (postgres-owner). Это owner базы — у него все права.
- ❌ Не подключаться к prod-БД в режиме write для разработки. У тебя есть локальный `docker compose up`.
- ❌ Не делать `DROP TABLE` или `TRUNCATE` на prod. Сначала через PR в миграции.
- ❌ Не светить `~/jarqyn/.env` на сервере — там все секреты в plain text.
- ❌ Не пушить `.env` в git. (Уже в `.gitignore`.)

## Если что-то пошло не так

```bash
ssh deploy@100.114.47.98
cd ~/jarqyn

# Текущее состояние:
docker compose -f docker-compose.yml -f docker-compose.prod.yml ps

# Логи конкретного сервиса:
docker compose -f docker-compose.yml -f docker-compose.prod.yml logs --tail 100 application-service

# Перезапустить один сервис (без trafic loss соседей):
docker compose -f docker-compose.yml -f docker-compose.prod.yml restart application-service

# Полный перезапуск (с downtime):
docker compose -f docker-compose.yml -f docker-compose.prod.yml down
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d

# Откатиться на конкретный коммит:
export IMAGE_TAG=<git-sha>
docker compose -f docker-compose.yml -f docker-compose.prod.yml pull
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```
