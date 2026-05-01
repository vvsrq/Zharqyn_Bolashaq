#!/usr/bin/env bash
# ============================================================================
# Этап P6 — Daily Postgres backups в Hetzner Object Storage
# ============================================================================
#
# Запуск (под deploy через sudo):
#   sudo S3_ENDPOINT=https://fsn1.your-objectstorage.com \
#        S3_BUCKET=jarqyn-backups \
#        S3_ACCESS_KEY=xxx \
#        S3_SECRET_KEY=yyy \
#        bash /tmp/03-backups.sh
#
# Что делает:
#   1. Ставит mc (MinIO Client — S3-compatible CLI)
#   2. Прописывает alias hetzner на твой Hetzner bucket
#   3. Создаёт скрипт /usr/local/bin/jarqyn-backup.sh:
#         - pg_dump из postgres-контейнера
#         - gzip
#         - upload в S3 с timestamp в имени
#         - удаление дампов старше 7 дней
#   4. Cron: запуск каждый день в 03:00
#
# Перед запуском:
#   1. Создай Object Storage bucket в Hetzner Cloud Console
#      (Resources → Object Storage → Create Bucket)
#   2. Получи access key (Cloud Console → Access Keys → Create)
#   3. Скопируй endpoint (выглядит как https://<region>.your-objectstorage.com)
# ============================================================================

set -euo pipefail

if [[ $EUID -ne 0 ]]; then
    echo "Запускай через sudo" >&2
    exit 1
fi

: "${S3_ENDPOINT:?Set S3_ENDPOINT}"
: "${S3_BUCKET:?Set S3_BUCKET}"
: "${S3_ACCESS_KEY:?Set S3_ACCESS_KEY}"
: "${S3_SECRET_KEY:?Set S3_SECRET_KEY}"

DEPLOY_DIR="${DEPLOY_DIR:-/home/deploy/jarqyn}"
RETENTION_DAYS="${RETENTION_DAYS:-7}"

# ─── Установка mc ────────────────────────────────────────────────────
if ! command -v mc &>/dev/null; then
    echo ">>> Installing mc"
    curl -sSL https://dl.min.io/client/mc/release/linux-amd64/mc -o /usr/local/bin/mc
    chmod +x /usr/local/bin/mc
fi

# ─── Конфиг алиаса ──────────────────────────────────────────────────
echo ">>> Configuring mc alias 'hetzner'"
mc alias set hetzner "${S3_ENDPOINT}" "${S3_ACCESS_KEY}" "${S3_SECRET_KEY}" >/dev/null

# Test connection
if ! mc ls "hetzner/${S3_BUCKET}" >/dev/null 2>&1; then
    echo "ОШИБКА: не могу прочитать bucket hetzner/${S3_BUCKET}." >&2
    echo "Проверь endpoint, access keys и что bucket создан." >&2
    exit 1
fi

# ─── Скрипт backup-а ────────────────────────────────────────────────
echo ">>> Writing /usr/local/bin/jarqyn-backup.sh"
cat > /usr/local/bin/jarqyn-backup.sh <<EOF
#!/usr/bin/env bash
set -euo pipefail

DEPLOY_DIR="${DEPLOY_DIR}"
S3_BUCKET="${S3_BUCKET}"
RETENTION_DAYS="${RETENTION_DAYS}"

cd "\${DEPLOY_DIR}"

# Имя контейнера — стандартное compose-имя
PG_CONTAINER=\$(docker compose -f docker-compose.yml -f docker-compose.prod.yml ps -q postgres)
if [[ -z "\${PG_CONTAINER}" ]]; then
    echo "Postgres container not found" >&2
    exit 1
fi

# Тянем POSTGRES_USER/DB из .env
POSTGRES_USER=\$(grep '^POSTGRES_USER=' "\${DEPLOY_DIR}/.env" | cut -d= -f2)
POSTGRES_DB=\$(grep '^POSTGRES_DB=' "\${DEPLOY_DIR}/.env" | cut -d= -f2)

TS=\$(date -u +%Y%m%d-%H%M%S)
DUMP_FILE="/tmp/jarqyn-\${TS}.sql.gz"

echo "[backup] dumping \${POSTGRES_DB}..."
docker exec "\${PG_CONTAINER}" pg_dump -U "\${POSTGRES_USER}" "\${POSTGRES_DB}" --clean --if-exists | gzip -9 > "\${DUMP_FILE}"

SIZE=\$(stat -c%s "\${DUMP_FILE}")
echo "[backup] uploading \${DUMP_FILE} (\${SIZE} bytes) to s3..."
mc cp "\${DUMP_FILE}" "hetzner/\${S3_BUCKET}/postgres/jarqyn-\${TS}.sql.gz"

echo "[backup] cleaning local"
rm -f "\${DUMP_FILE}"

echo "[backup] retention: removing dumps older than \${RETENTION_DAYS} days"
CUTOFF=\$(date -u -d "\${RETENTION_DAYS} days ago" +%Y%m%d)
mc ls "hetzner/\${S3_BUCKET}/postgres/" | awk '{print \$NF}' | while read -r f; do
    DATE_PART=\$(echo "\$f" | grep -oE '[0-9]{8}' | head -1)
    if [[ -n "\$DATE_PART" ]] && [[ "\$DATE_PART" < "\$CUTOFF" ]]; then
        echo "[backup] removing \$f"
        mc rm "hetzner/\${S3_BUCKET}/postgres/\$f"
    fi
done

echo "[backup] done"
EOF
chmod +x /usr/local/bin/jarqyn-backup.sh

# ─── Cron ───────────────────────────────────────────────────────────
echo ">>> Adding cron entry (daily 03:00 UTC)"
cat > /etc/cron.d/jarqyn-backup <<'EOF'
# m h dom mon dow user command
0 3 * * * root /usr/local/bin/jarqyn-backup.sh >> /var/log/jarqyn-backup.log 2>&1
EOF
chmod 644 /etc/cron.d/jarqyn-backup

# ─── Прогон в первый раз для проверки ──────────────────────────────
echo ">>> Running first backup now..."
/usr/local/bin/jarqyn-backup.sh

echo ""
echo "✅ Backups настроены. Cron 03:00 UTC ежедневно."
echo "   Логи: /var/log/jarqyn-backup.log"
echo "   Чек: mc ls hetzner/${S3_BUCKET}/postgres/"
