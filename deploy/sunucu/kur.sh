#!/usr/bin/env bash
# Boş Ubuntu 24.04 sunucuyu hazırlar (root ile bir kez). Güncelleme, güvenlik duvarı, 4 GB takas alanı, Docker.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
apt-get update -q && apt-get -yq upgrade
apt-get -yq install ca-certificates curl ufw fail2ban unattended-upgrades
systemctl enable --now unattended-upgrades fail2ban

# Yalnız SSH ve web açık
ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp && ufw --force enable

# Derleme anında bellek yetmezse siteyi düşürmesin
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

command -v docker >/dev/null || curl -fsSL https://get.docker.com | sh
# Kayıtlar diski doldurmasın
cat > /etc/docker/daemon.json <<'J'
{ "log-driver": "json-file", "log-opts": { "max-size": "20m", "max-file": "3" } }
J
systemctl restart docker && systemctl enable docker
mkdir -p /opt/piinti
docker compose version && free -h && df -h /
