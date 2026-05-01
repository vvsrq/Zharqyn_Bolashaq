# Server setup (Hetzner production)

Скрипты запускаются строго **по порядку**, каждый — один раз на свежем сервере.

## P1 → P2 — стартовый bootstrap

```bash
# С твоего mac (один раз, на свежем сервере):
scp infra/server/01-bootstrap.sh root@<server-ip>:/tmp/
ssh root@<server-ip> 'bash /tmp/01-bootstrap.sh'

# После этого root login отключён. Дальше только через deploy:
ssh deploy@<server-ip>

# На сервере (под deploy):
# 1. Получи Tailscale auth-key на https://login.tailscale.com/admin/settings/keys
# 2. Запусти:
TAILSCALE_AUTH_KEY=tskey-auth-... bash /tmp/02-tailscale.sh
```

## После P2

- SSH работает только по ключу
- Публично открыты только 22, 80, 443
- Postgres/Redis/MinIO/RabbitMQ закрыты от интернета, доступны команде через Tailscale
- Docker + compose установлены
- Swap 4 ГБ
- Auto security updates

## Дальше — этапы P3..P8

Каждый сделаем когда дойдём:
- P3: GitHub репо + защита веток
- P4: домен + Caddy + TLS
- P5: CI/CD на GitHub Actions
- P6: backups Postgres → Hetzner Object Storage
- P7: мониторинг (Uptime Kuma)
- P8: prod секреты, JVM tuning, log rotation
