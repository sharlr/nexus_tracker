#!/bin/bash
# NEXUS RAJAN TRACKER PRO — Health check script (called by n8n every 5 minutes)
# © Copyright NEXUS RAJAN 2026 DJIBOUTI

ISSUES=""
STATUS="ok"

# 1. API health
API_STATUS=$(curl -sf http://127.0.0.1:3080/health 2>/dev/null | python3 -c "import sys,json; print(json.load(sys.stdin).get('status','fail'))" 2>/dev/null || echo "unreachable")
[ "$API_STATUS" != "ok" ] && ISSUES="$ISSUES|API:$API_STATUS" && STATUS="fail"

# 2. All tracker containers running
for CONTAINER in tracker-api tracker-frontend tracker-postgres-master tracker-redis tracker-nginx; do
    STATE=$(docker inspect --format='{{.State.Running}}' "$CONTAINER" 2>/dev/null || echo "false")
    [ "$STATE" != "true" ] && ISSUES="$ISSUES|container_down:$CONTAINER" && STATUS="fail"
done

# 3. Disk usage > 85%
DISK_USED=$(df / | awk 'NR==2{print $5}' | tr -d '%')
[ "$DISK_USED" -gt 85 ] && ISSUES="$ISSUES|disk:${DISK_USED}%" && STATUS="warn"

# 4. Memory > 90%
MEM_USED=$(free | awk 'NR==2{printf "%d", $3/$2*100}')
[ "$MEM_USED" -gt 90 ] && ISSUES="$ISSUES|memory:${MEM_USED}%" && STATUS="warn"

# 5. SSL cert expiry (warn if < 14 days)
CERT_EXPIRY=$(echo | openssl s_client -connect tracker.nexusrajan.com:443 2>/dev/null | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2 || echo "")
if [ -n "$CERT_EXPIRY" ]; then
    DAYS_LEFT=$(( ($(date -d "$CERT_EXPIRY" +%s) - $(date +%s)) / 86400 ))
    [ "$DAYS_LEFT" -lt 14 ] && ISSUES="$ISSUES|ssl_expiry:${DAYS_LEFT}days" && STATUS="warn"
fi

# Output for n8n to parse
echo "STATUS=$STATUS"
echo "ISSUES=$ISSUES"
echo "DISK=${DISK_USED}%"
echo "MEMORY=${MEM_USED}%"
echo "TIMESTAMP=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
