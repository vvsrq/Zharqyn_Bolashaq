#!/usr/bin/env bash
# ============================================================================
# Этап P1 — Bootstrap нового Hetzner сервера (Ubuntu 22.04/24.04)
# ============================================================================
#
# Запускается ОДИН РАЗ на свежем сервере, под root.
#
# Что делает:
#   1. Обновляет систему
#   2. Создаёт не-root юзера 'deploy' с sudo
#   3. Копирует SSH-ключи root → deploy
#   4. Настраивает SSH (отключает password auth, отключает root login)
#   5. Включает ufw firewall (22, 80, 443)
#   6. Ставит fail2ban
#   7. Добавляет 4GB swap
#   8. Включает unattended-upgrades для security патчей
#   9. Ставит docker + compose plugin
#
# После запуска:
#   - root login по SSH отключён
#   - заходи как: ssh deploy@<server-ip>
#   - все команды через sudo
#
# Использование:
#   scp infra/server/01-bootstrap.sh root@<server-ip>:/tmp/
#   ssh root@<server-ip> 'bash /tmp/01-bootstrap.sh'
# ============================================================================

set -euo pipefail

# ─── Параметры (можно override через env) ─────────────────────────────────
DEPLOY_USER="${DEPLOY_USER:-deploy}"
SWAP_SIZE_GB="${SWAP_SIZE_GB:-4}"

# ─── Проверки ─────────────────────────────────────────────────────────────
if [[ $EUID -ne 0 ]]; then
    echo "ОШИБКА: запускай под root (или sudo)" >&2
    exit 1
fi

if [[ ! -d /root/.ssh ]] || [[ ! -s /root/.ssh/authorized_keys ]]; then
    echo "ОШИБКА: у root нет authorized_keys. Hetzner должен был добавить твой ключ при создании сервера." >&2
    echo "Если ставил пароль — сначала: mkdir -p /root/.ssh && echo 'твой-публичный-ключ' >> /root/.ssh/authorized_keys" >&2
    exit 1
fi

echo ">>> Шаг 1/9: apt update + upgrade"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get upgrade -y

echo ">>> Шаг 2/9: создание юзера ${DEPLOY_USER}"
if ! id -u "${DEPLOY_USER}" &>/dev/null; then
    adduser --disabled-password --gecos "" "${DEPLOY_USER}"
    usermod -aG sudo "${DEPLOY_USER}"
    # NOPASSWD sudo — иначе CI не сможет выполнять команды
    echo "${DEPLOY_USER} ALL=(ALL) NOPASSWD:ALL" > /etc/sudoers.d/${DEPLOY_USER}
    chmod 440 /etc/sudoers.d/${DEPLOY_USER}
fi

echo ">>> Шаг 3/9: копирование SSH-ключей root → ${DEPLOY_USER}"
mkdir -p /home/${DEPLOY_USER}/.ssh
cp /root/.ssh/authorized_keys /home/${DEPLOY_USER}/.ssh/authorized_keys
chmod 700 /home/${DEPLOY_USER}/.ssh
chmod 600 /home/${DEPLOY_USER}/.ssh/authorized_keys
chown -R ${DEPLOY_USER}:${DEPLOY_USER} /home/${DEPLOY_USER}/.ssh

echo ">>> Шаг 4/9: SSH hardening"
cat > /etc/ssh/sshd_config.d/99-hardening.conf <<'EOF'
PasswordAuthentication no
PermitRootLogin no
PubkeyAuthentication yes
ChallengeResponseAuthentication no
UsePAM yes
X11Forwarding no
PrintMotd no
ClientAliveInterval 300
ClientAliveCountMax 2
EOF
# Ubuntu 24.04 использует socket activation (ssh.socket), а на 22.04
# работает классическая ssh.service. Пробуем оба варианта по очереди.
systemctl restart ssh.socket 2>/dev/null \
    || systemctl reload ssh.service 2>/dev/null \
    || systemctl reload sshd.service 2>/dev/null \
    || true

echo ">>> Шаг 5/9: ufw firewall"
apt-get install -y ufw
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp comment 'SSH'
ufw allow 80/tcp comment 'HTTP (Caddy)'
ufw allow 443/tcp comment 'HTTPS (Caddy)'
ufw --force enable

echo ">>> Шаг 6/9: fail2ban"
apt-get install -y fail2ban
cat > /etc/fail2ban/jail.d/sshd.local <<'EOF'
[sshd]
enabled = true
port = ssh
maxretry = 5
bantime = 3600
findtime = 600
EOF
systemctl enable --now fail2ban

echo ">>> Шаг 7/9: swap ${SWAP_SIZE_GB}GB"
if ! swapon --show | grep -q '/swapfile'; then
    fallocate -l ${SWAP_SIZE_GB}G /swapfile
    chmod 600 /swapfile
    mkswap /swapfile
    swapon /swapfile
    echo '/swapfile none swap sw 0 0' >> /etc/fstab
    # Меньше swappiness — пусть лучше держит в RAM пока возможно
    echo 'vm.swappiness=10' > /etc/sysctl.d/99-swappiness.conf
    sysctl -p /etc/sysctl.d/99-swappiness.conf
fi

echo ">>> Шаг 8/9: unattended-upgrades (auto security patches)"
apt-get install -y unattended-upgrades
dpkg-reconfigure -f noninteractive unattended-upgrades

echo ">>> Шаг 9/9: Docker + compose plugin"
if ! command -v docker &>/dev/null; then
    apt-get install -y ca-certificates curl gnupg
    install -m 0755 -d /etc/apt/keyrings
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
    chmod a+r /etc/apt/keyrings/docker.gpg

    . /etc/os-release
    echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $VERSION_CODENAME stable" > /etc/apt/sources.list.d/docker.list

    apt-get update -y
    apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

    systemctl enable --now docker
fi
usermod -aG docker ${DEPLOY_USER}

echo ""
echo "============================================================"
echo "✅ Bootstrap завершён."
echo ""
echo "Дальше:"
echo "  1. ВЫЙДИ из этой root-сессии"
echo "  2. Зайди заново как: ssh ${DEPLOY_USER}@<server-ip>"
echo "  3. Запусти 02-tailscale.sh для подключения сервера в tailnet"
echo "============================================================"
