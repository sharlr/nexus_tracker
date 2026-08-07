#!/bin/bash
# NEXUS RAJAN TRACKER PRO — Automated backup script
# Backs up all tenant databases + uploads volume
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
set -e

BACKUP_DIR="/opt/tracker/backups"
TIMESTAMP=$(date '+%Y%m%d_%H%M%S')
RETENTION_DAYS=30
LOG_FILE="/opt/tracker/backup.log"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_FILE"; }

mkdir -p "$BACKUP_DIR"
log "=== Backup started: $TIMESTAMP ==="

# Get list of all tracker databases
DATABASES=$(docker exec tracker-postgres-master psql -U tracker_master -t -c \
    "SELECT db_name FROM tenants WHERE is_active=TRUE;" 2>/dev/null | tr -d ' ')

DATABASES="tracker_master $DATABASES"

BACKED_UP=0
FAILED=0

for DB in $DATABASES; do
    [ -z "$DB" ] && continue
    BACKUP_FILE="$BACKUP_DIR/${DB}_${TIMESTAMP}.sql.gz"
    log "Backing up: $DB → $BACKUP_FILE"

    if docker exec tracker-postgres-master pg_dump -U tracker_master "$DB" 2>/dev/null | gzip > "$BACKUP_FILE"; then
        SIZE=$(du -sh "$BACKUP_FILE" | cut -f1)
        log "✅ $DB backed up ($SIZE)"
        BACKED_UP=$((BACKED_UP + 1))
    else
        log "❌ Failed to backup $DB"
        FAILED=$((FAILED + 1))
    fi
done

# Backup uploads volume
UPLOADS_BACKUP="$BACKUP_DIR/uploads_${TIMESTAMP}.tar.gz"
log "Backing up uploads volume..."
docker run --rm -v tracker_uploads:/data alpine tar czf - /data 2>/dev/null > "$UPLOADS_BACKUP" \
    && log "✅ Uploads backed up ($(du -sh "$UPLOADS_BACKUP" | cut -f1))" \
    || log "❌ Uploads backup failed"

# Purge old backups
log "Purging backups older than $RETENTION_DAYS days..."
find "$BACKUP_DIR" -name "*.gz" -mtime +$RETENTION_DAYS -delete
REMAINING=$(find "$BACKUP_DIR" -name "*.gz" | wc -l)

log "=== Backup complete: $BACKED_UP DBs backed up, $FAILED failed, $REMAINING total files ==="
echo "BACKED_UP=$BACKED_UP"
echo "FAILED=$FAILED"
echo "REMAINING_FILES=$REMAINING"
[ "$FAILED" -eq 0 ] && echo "STATUS=ok" || echo "STATUS=partial_failure"
