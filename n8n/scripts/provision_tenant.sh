#!/bin/bash
# NEXUS RAJAN TRACKER PRO — Tenant provisioning script (called by n8n)
# Usage: ./provision_tenant.sh <slug> <company_name> <admin_email> <admin_password>
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
set -e

SLUG="$1"
COMPANY="$2"
ADMIN_EMAIL="$3"
ADMIN_PASSWORD="$4"
API_URL="http://127.0.0.1:3080/api/v1"
LOG_FILE="/opt/tracker/provision.log"
TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')

log() { echo "[$TIMESTAMP] $1" | tee -a "$LOG_FILE"; }

if [ -z "$SLUG" ] || [ -z "$COMPANY" ] || [ -z "$ADMIN_EMAIL" ] || [ -z "$ADMIN_PASSWORD" ]; then
    echo "Usage: $0 <slug> <company_name> <admin_email> <admin_password>"
    exit 1
fi

log "=== Provisioning tenant: $SLUG ($COMPANY) ==="

# Get superadmin token from env
SA_TOKEN=$(curl -sf -X POST "$API_URL/auth/superadmin/login" \
    -d "username=${SUPERADMIN_EMAIL:-admin@nexusrajan.dj}&password=${SUPERADMIN_PASSWORD}" \
    | python3 -c "import sys,json; print(json.load(sys.stdin)['access_token'])" 2>/dev/null)

if [ -z "$SA_TOKEN" ]; then
    log "❌ Failed to get superadmin token"
    echo "FAILED: cannot authenticate as superadmin"
    exit 1
fi

log "✅ Superadmin authenticated"

# Create tenant via API
RESPONSE=$(curl -sf -X POST "$API_URL/superadmin/tenants" \
    -H "Authorization: Bearer $SA_TOKEN" \
    -H "Content-Type: application/json" \
    -d "{
        \"slug\": \"$SLUG\",
        \"company_name\": \"$COMPANY\",
        \"admin_email\": \"$ADMIN_EMAIL\",
        \"admin_name\": \"$COMPANY Admin\",
        \"admin_password\": \"$ADMIN_PASSWORD\",
        \"plan\": \"professional\",
        \"max_employees\": 100
    }" 2>/dev/null)

if echo "$RESPONSE" | grep -q '"slug"'; then
    log "✅ Tenant '$SLUG' provisioned successfully"
    echo "SUCCESS: https://${SLUG}.tracker.nexusrajan.com"
else
    log "❌ Provisioning failed: $RESPONSE"
    echo "FAILED: $RESPONSE"
    exit 1
fi
