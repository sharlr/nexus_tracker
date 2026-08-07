#!/bin/bash
# NEXUS RAJAN TRACKER PRO — Deployment script (called by n8n)
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
set -e

PROJECT_DIR="/opt/tracker"
LOG_FILE="/opt/tracker/deploy.log"
TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')

log() { echo "[$TIMESTAMP] $1" | tee -a "$LOG_FILE"; }

log "=== NEXUS RAJAN TRACKER PRO — Deployment started ==="

# Pull latest code
cd "$PROJECT_DIR"
log "Pulling latest code..."
git pull origin main 2>&1 | tee -a "$LOG_FILE"

# Build and restart containers (zero-downtime order)
log "Building backend image..."
docker compose build tracker-api 2>&1 | tee -a "$LOG_FILE"

log "Building frontend image..."
docker compose build tracker-frontend 2>&1 | tee -a "$LOG_FILE"

log "Restarting services..."
docker compose up -d --no-deps tracker-api tracker-frontend tracker-nginx 2>&1 | tee -a "$LOG_FILE"

# Wait for health check
log "Waiting for API health check..."
sleep 8
HEALTH=$(curl -sf http://127.0.0.1:3080/health 2>/dev/null | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('status','unknown'))" 2>/dev/null || echo "unreachable")

if [ "$HEALTH" = "ok" ]; then
    log "✅ Deployment successful — API is healthy"
    echo "SUCCESS: $(git log -1 --pretty='%h %s')"
else
    log "❌ Health check failed — status: $HEALTH"
    echo "FAILED: health=$HEALTH"
    exit 1
fi
