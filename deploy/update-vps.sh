#!/usr/bin/env bash
# Update the tracker running on the VPS to this repository's version, keeping all data.
#
#   git clone https://github.com/sharlr/nexus_tracker.git /root/nexus_tracker_git
#   bash /root/nexus_tracker_git/deploy/update-vps.sh
#
# Later updates: cd /root/nexus_tracker_git && git pull && bash deploy/update-vps.sh
#
# What it does:
#  1. finds the currently running tracker (compose project name, folder, data volume)
#  2. backs up all databases to /root/tracker_backup_<date>.sql
#  3. copies the existing .env (passwords/keys) next to this code and keeps the host port 127.0.0.1:19000
#  4. rebuilds under the SAME compose project name, so the same data volumes are reused
#  5. checks the API is the new version
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"

if docker inspect tracker-api >/dev/null 2>&1; then
  PROJECT=$(docker inspect tracker-api --format '{{ index .Config.Labels "com.docker.compose.project" }}')
  OLD_DIR=$(docker inspect tracker-api --format '{{ index .Config.Labels "com.docker.compose.project.working_dir" }}')
else
  PROJECT=tracker; OLD_DIR=""
fi
VOLUME_BEFORE=$(docker inspect tracker-postgres-master --format '{{range .Mounts}}{{if eq .Destination "/var/lib/postgresql/data"}}{{.Name}}{{end}}{{end}}' 2>/dev/null || true)
echo "Running project : ${PROJECT}"
echo "Running from    : ${OLD_DIR:-<none>}"
echo "Database volume : ${VOLUME_BEFORE:-<none>}"

# 1. backup
if [ -n "$VOLUME_BEFORE" ]; then
  BACKUP="/root/tracker_backup_$(date +%F_%H%M).sql"
  docker exec tracker-postgres-master pg_dumpall -U tracker_master > "$BACKUP"
  echo "Backup written  : $BACKUP ($(du -h "$BACKUP" | cut -f1))"
fi

# 2. configuration
if [ ! -f "$HERE/.env" ]; then
  if [ -n "$OLD_DIR" ] && [ -f "$OLD_DIR/.env" ]; then cp "$OLD_DIR/.env" "$HERE/.env"; echo "Copied .env from $OLD_DIR"
  else echo "No .env found. Create $HERE/.env from .env.example first."; exit 1; fi
fi
grep -q '^TRACKER_HTTP_PORT=' "$HERE/.env" || echo 'TRACKER_HTTP_PORT=127.0.0.1:19000' >> "$HERE/.env"
for v in MASTER_DB_PASS SECRET_KEY; do grep -q "^$v=" "$HERE/.env" || { echo "$v missing in .env"; exit 1; }; done

# 3. rebuild under the same project name (same volumes, same data)
cd "$HERE"
docker compose -p "$PROJECT" up -d --build --remove-orphans
# nginx keeps the old container addresses of rebuilt api/frontend until restarted (otherwise: 502 Bad Gateway)
docker restart tracker-nginx >/dev/null

# 4. verify the data volume did not change
VOLUME_AFTER=$(docker inspect tracker-postgres-master --format '{{range .Mounts}}{{if eq .Destination "/var/lib/postgresql/data"}}{{.Name}}{{end}}{{end}}')
if [ -n "$VOLUME_BEFORE" ] && [ "$VOLUME_BEFORE" != "$VOLUME_AFTER" ]; then
  echo "!! The database volume changed ($VOLUME_BEFORE -> $VOLUME_AFTER). Your data is still in $VOLUME_BEFORE."
  echo "!! Stopping here; nothing was deleted. Send this output for help."
  exit 1
fi

# 5. check the new API is live: a new-only endpoint answers 400 ("missing company"); the old API answers 404
PORT=$(grep -E '^TRACKER_HTTP_PORT=' .env | cut -d= -f2)
echo "Waiting for the API…"
code=000
for i in $(seq 1 45); do
  code=$(curl -s -o /dev/null -w '%{http_code}' "http://${PORT}/api/v1/portal/me" || true)
  [ "$code" = "400" ] && break; sleep 2
done
if [ "$code" = "400" ]; then echo "API check       : new version is live"; else echo "API check       : FAILED ($code) - see: docker logs tracker-api"; fi
docker logs tracker-api 2>&1 | grep -iE "migration failed|error" | tail -5 || true
echo "Done. Open https://tr.nexusrajan.com and press Ctrl+F5."
