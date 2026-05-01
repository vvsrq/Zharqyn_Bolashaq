#!/usr/bin/env bash
# Догоняем шаги 5-9 после того как родительский скрипт сломался
# на `systemctl reload ssh` (Ubuntu 24.04 socket activation).
#
# Запуск под deploy через sudo:
#   sudo bash /tmp/01b-bootstrap-finish.sh

set -euo pipefail

if [[ $EUID -ne 0 ]]; then
    echo "Запускай через sudo" >&2
    exit 1
fi

DEPLOY_USER="${DEPLOY_USER:-deploy}"
SWAP_SIZE_GB="${SWAP_SIZE_GB:-4}"

export DEBIAN_FRONTEND=noninteractive

# ─── reload ssh правильным способом ────────────────────────────────────
echo ">>> reload ssh (Ubuntu 24.04 way)"
# На 24.04 systemd использует ssh.socket + ssh@.service.
# Просто рестартуем socket — следующее новое соединение прочитает свежий конфиг.
systemctl restart ssh.socket 2>/dev/null || systemctl restart ssh.service 2>/dev/null || true

# ─── Шаг 5: ufw ──────────────────────────────────────────────────────
echo ">>> Шаг 5: ufw firewall"
apt-get install -y ufw
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp comment 'SSH'
ufw allow 80/tcp comment 'HTTP (Caddy)'
ufw allow 443/tcp comment 'HTTPS (Caddy)'
ufw --force enable

# ─── Шаг 6: fail2ban ─────────────────────────────────────────────────
echo ">>> Шаг 6: fail2ban"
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

# ─── Шаг 7: swap ─────────────────────────────────────────────────────
echo ">>> Шаг 7: swap ${SWAP_SIZE_GB}GB"
if ! swapon --show | grep -q '/swapfile'; then
    fallocate -l ${SWAP_SIZE_GB}G /swapfile
    chmod 600 /swapfile
    mkswap /swapfile
    swapon /swapfile
    echo '/swapfile none swap sw 0 0' >> /etc/fstab
    echo 'vm.swappiness=10' > /etc/sysctl.d/99-swappiness.conf
    sysctl -p /etc/sysctl.d/99-swappiness.conf
fi

# ─── Шаг 8: unattended-upgrades ─────────────────────────────────────
echo ">>> Шаг 8: unattended-upgrades"
apt-get install -y unattended-upgrades
dpkg-reconfigure -f noninteractive unattended-upgrades

# ─── Шаг 9: docker ──────────────────────────────────────────────────
echo ">>> Шаг 9: docker"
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
echo "✅ Bootstrap-finish завершён."
ufw status
echo
docker --version
docker compose version
