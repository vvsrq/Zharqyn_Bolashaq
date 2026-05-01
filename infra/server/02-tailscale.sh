#!/usr/bin/env bash
# ============================================================================
# Этап P2 — Tailscale: подключение сервера в приватную mesh-сеть
# ============================================================================
#
# Запускается под deploy (sudo) после 01-bootstrap.sh.
#
# Что делает:
#   1. Ставит tailscale
#   2. Подключает сервер к tailnet (нужен auth-key из tailscale.com)
#   3. Включает ssh-доступ только через tailscale (опционально, по флагу)
#   4. Настраивает Postgres слушать ещё и на tailscale-интерфейсе
#
# Перед запуском:
#   1. Зарегистрируйся на https://login.tailscale.com (через GitHub/Google)
#   2. Создай reusable auth-key:
#      Admin Console → Settings → Keys → Generate auth key
#      ☑ Reusable, ☑ Ephemeral=off, expiry 1 day
#   3. Запусти:
#      TAILSCALE_AUTH_KEY=tskey-auth-... bash /tmp/02-tailscale.sh
#
# После запуска:
#   - Команда tailscale ip -4   покажет IP сервера в tailnet (10.x.x.x)
#   - С твоего mac: установи Tailscale, войди в тот же аккаунт →
#     ssh deploy@<tailscale-ip>  будет работать без публичного интернета
# ============================================================================

set -euo pipefail

if [[ -z "${TAILSCALE_AUTH_KEY:-}" ]]; then
    echo "ОШИБКА: установи переменную TAILSCALE_AUTH_KEY перед запуском." >&2
    echo "Получить на https://login.tailscale.com/admin/settings/keys" >&2
    exit 1
fi

# ─── Шаг 1: Установка tailscale ─────────────────────────────────────────
if ! command -v tailscale &>/dev/null; then
    echo ">>> Установка tailscale"
    curl -fsSL https://tailscale.com/install.sh | sudo sh
fi

# ─── Шаг 2: Подключение к tailnet ───────────────────────────────────────
echo ">>> tailscale up"
sudo tailscale up \
    --authkey "${TAILSCALE_AUTH_KEY}" \
    --hostname "$(hostname)" \
    --accept-routes \
    --ssh

TS_IP=$(tailscale ip -4)
echo "Tailscale IP сервера: ${TS_IP}"

# ─── Шаг 3: ufw — разрешаем Postgres ТОЛЬКО через tailscale ─────────────
echo ">>> ufw: открываем 5432 только на интерфейсе tailscale0"
sudo ufw allow in on tailscale0 to any port 5432 comment 'Postgres via tailscale'
sudo ufw allow in on tailscale0 to any port 6379 comment 'Redis via tailscale'
sudo ufw allow in on tailscale0 to any port 9000 comment 'MinIO API via tailscale'
sudo ufw allow in on tailscale0 to any port 9001 comment 'MinIO Console via tailscale'
sudo ufw allow in on tailscale0 to any port 15672 comment 'RabbitMQ UI via tailscale'

# Можно полностью убрать SSH из публичного интернета (раскомментируй на свой риск):
#   sudo ufw delete allow 22/tcp
#   sudo ufw allow in on tailscale0 to any port 22

echo ""
echo "============================================================"
echo "✅ Tailscale поднят."
echo ""
echo "Tailscale IP: ${TS_IP}"
echo ""
echo "Дальше:"
echo "  1. Установи Tailscale на свой mac (https://tailscale.com/download)"
echo "  2. Войди в тот же аккаунт"
echo "  3. С mac: ssh deploy@${TS_IP}"
echo "  4. Когда подключатся другие — добавишь их в admin консоли"
echo "  5. Postgres команды смогут пингать через tailscale IP по 5432"
echo "============================================================"
