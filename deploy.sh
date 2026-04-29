#!/usr/bin/env bash
# ================================================================
# deploy.sh – Full deployment script for Lizandro personal website
# Run once on a fresh Ubuntu 22.04 VPS, then use for updates.
# Usage:
#   chmod +x deploy.sh
#   ./deploy.sh setup    # First-time install
#   ./deploy.sh update   # Pull latest code & restart
# ================================================================
set -euo pipefail

# ── CONFIG – edit these before running ──────────────────────────
DOMAIN="tudominio.com"
APP_DIR="/var/www/lizandro"
REPO_URL="https://github.com/tu-usuario/tu-repo.git"  # or use scp/rsync
NODE_VERSION="20"
APP_USER="www-data"
PM2_LOG_DIR="/var/log/pm2"
# ────────────────────────────────────────────────────────────────

GREEN='\033[0;32m'; YELLOW='\033[1;33m'; NC='\033[0m'
info()  { echo -e "${GREEN}[+]${NC} $1"; }
warn()  { echo -e "${YELLOW}[!]${NC} $1"; }

# ────────────────────────────────────────────────────────────────
setup() {
    info "Starting full setup for $DOMAIN"

    info "Updating system packages..."
    apt-get update -qq && apt-get upgrade -y -qq

    info "Installing Node.js $NODE_VERSION..."
    curl -fsSL https://deb.nodesource.com/setup_${NODE_VERSION}.x | bash -
    apt-get install -y nodejs

    info "Installing Nginx, Certbot, Git..."
    apt-get install -y nginx certbot python3-certbot-nginx git ufw

    info "Configuring firewall..."
    ufw --force enable
    ufw allow OpenSSH
    ufw allow 'Nginx Full'

    info "Installing PM2 globally..."
    npm install -g pm2
    mkdir -p "$PM2_LOG_DIR"

    info "Creating app directory..."
    mkdir -p "$APP_DIR"
    chown -R "$APP_USER:$APP_USER" "$APP_DIR" 2>/dev/null || true

    if [ -d "$APP_DIR/.git" ]; then
        info "Pulling latest code..."
        git -C "$APP_DIR" pull
    else
        info "Cloning repository..."
        git clone "$REPO_URL" "$APP_DIR"
    fi

    info "Installing backend dependencies..."
    cd "$APP_DIR/backend"
    npm ci --omit=dev

    info "Setting up environment file..."
    if [ ! -f "$APP_DIR/backend/.env" ]; then
        cp "$APP_DIR/backend/.env.example" "$APP_DIR/backend/.env"
        warn "⚠  Edit $APP_DIR/backend/.env before starting the app!"
        warn "   Set SMTP credentials, ALLOWED_ORIGIN=$DOMAIN, etc."
    fi

    info "Ensuring DB directory is writable..."
    mkdir -p "$APP_DIR/backend/db"
    chown -R "$APP_USER:$APP_USER" "$APP_DIR/backend/db" 2>/dev/null || true

    info "Configuring Nginx..."
    cp "$APP_DIR/nginx/lizandro.conf" "/etc/nginx/sites-available/lizandro"
    sed -i "s/tudominio.com/$DOMAIN/g" /etc/nginx/sites-available/lizandro
    ln -sf /etc/nginx/sites-available/lizandro /etc/nginx/sites-enabled/lizandro
    rm -f /etc/nginx/sites-enabled/default
    nginx -t && systemctl reload nginx

    info "Obtaining SSL certificate..."
    certbot --nginx -d "$DOMAIN" -d "www.$DOMAIN" \
        --non-interactive --agree-tos \
        --email "lizandrolm@gmail.com" \
        --redirect || warn "Certbot failed – check DNS and retry: certbot --nginx -d $DOMAIN"

    info "Starting app with PM2..."
    cd "$APP_DIR"
    pm2 start ecosystem.config.js --env production
    pm2 save
    pm2 startup systemd -u root --hp /root | tail -1 | bash || true

    echo ""
    info "✅ Deployment complete!"
    info "   Site: https://$DOMAIN"
    warn "   Remember to edit $APP_DIR/backend/.env with real credentials."
}

# ────────────────────────────────────────────────────────────────
update() {
    info "Pulling latest code..."
    git -C "$APP_DIR" pull

    info "Reinstalling backend dependencies..."
    cd "$APP_DIR/backend"
    npm ci --omit=dev

    info "Reloading app (zero-downtime)..."
    pm2 reload lizandro-web --update-env

    info "Reloading Nginx..."
    nginx -t && systemctl reload nginx

    info "✅ Update complete!"
}

# ────────────────────────────────────────────────────────────────
case "${1:-help}" in
    setup)  setup  ;;
    update) update ;;
    *)
        echo "Usage: $0 {setup|update}"
        echo "  setup  – First-time VPS installation"
        echo "  update – Pull latest code and reload"
        exit 1
        ;;
esac
