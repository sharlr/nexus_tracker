# NEXUS RAJAN TRACKER PRO — n8n Automation Guide
## Complete deployment and operations automation
**© Copyright NEXUS RAJAN 2026 DJIBOUTI**

---

## WHAT n8n AUTOMATES FOR YOU

| Automation | Trigger | What it does |
|---|---|---|
| Auto-deploy | Git push to main | Pulls code, rebuilds containers, health-checks, notifies |
| Tenant provisioning | Webhook (API call) | Creates DB, applies schema, sends welcome email |
| Health monitoring | Every 5 minutes | Checks all containers + disk + memory + SSL, alerts on failure |
| Daily backup | 2:00 AM daily | Backs up all tenant DBs + uploads, purges old backups |
| SSL renewal | Every Sunday 3:00 AM | Runs certbot renew, reloads Nginx |
| APK build | Webhook (manual) | Triggers EAS CLI build for HR + Employee APKs, sends download link |
| Docker cleanup | Every Saturday 4:00 AM | Prunes old images/containers, reports freed space |

All alerts go to **Telegram** (instant) and **email** (backup). You get notified of every deployment, every failure, every backup, and every SSL renewal — without logging in to the server.

---

## 1. INSTALL n8n ALONGSIDE YOUR EXISTING STACK

Your server already runs ERPNext (port 8080) and WordPress (port 9000). n8n uses port 5678 and its own isolated Docker network.

```bash
# SSH into your server
ssh root@187.124.176.238

# Navigate to your tracker project
cd /opt/tracker

# Start n8n alongside the tracker stack
docker compose -f docker-compose.yml -f n8n/docker-compose.n8n.yml up -d tracker-n8n

# Verify it started
docker ps | grep tracker-n8n
# Expected: tracker-n8n ... Up ... 0.0.0.0:5678->5678/tcp
```

---

## 2. ADD n8n TO HOST NGINX (HTTPS access)

Add a server block to your host Nginx so you can access n8n at `https://n8n.tracker.nexusrajan.com`:

```bash
cat > /etc/nginx/sites-available/n8n << 'NGINX'
server {
    listen 80;
    server_name n8n.tracker.nexusrajan.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name n8n.tracker.nexusrajan.com;

    ssl_certificate /etc/letsencrypt/live/tracker.nexusrajan.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/tracker.nexusrajan.com/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:5678;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        # Required for n8n websocket connections
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 86400;
    }
}
NGINX

ln -s /etc/nginx/sites-available/n8n /etc/nginx/sites-enabled/n8n
nginx -t && systemctl reload nginx
```

Access n8n at: **https://n8n.tracker.nexusrajan.com**
Login with: `admin` / the `N8N_PASSWORD` you set in `.env`

---

## 3. SET UP TELEGRAM BOT (for instant alerts)

1. Open Telegram, search for **@BotFather**
2. Send `/newbot`, follow prompts, copy the **bot token**
3. Open your bot, send any message
4. Get your chat ID:
   ```
   https://api.telegram.org/bot<YOUR_TOKEN>/getUpdates
   ```
   Look for `"chat":{"id":XXXXXXXX}` in the response
5. Add to your `.env`:
   ```env
   TELEGRAM_BOT_TOKEN=1234567890:ABCdefGHI...
   TELEGRAM_CHAT_ID=123456789
   ```
6. Restart n8n:
   ```bash
   docker compose -f docker-compose.yml -f n8n/docker-compose.n8n.yml restart tracker-n8n
   ```

---

## 4. IMPORT WORKFLOWS INTO n8n

n8n workflows are stored as JSON files in `n8n/workflows/`. Import them via the n8n UI:

1. Open **https://n8n.tracker.nexusrajan.com**
2. Click **Workflows** → **Import from file**
3. Import each file from `n8n/workflows/`:
   - `01_auto_deploy.json`
   - `02_provision_tenant.json`
   - `03_health_monitor.json`
   - `04_daily_backup.json`
   - `05_ssl_renewal.json`
   - `06_build_apk.json`
   - `07_docker_cleanup.json`

**Or import via CLI (faster):**
```bash
# Copy workflows into n8n container
docker cp n8n/workflows/. tracker-n8n:/home/node/.n8n/workflows/

# Or use n8n CLI to import
docker exec tracker-n8n n8n import:workflow --separate --input=/opt/tracker/n8n/workflows/
```

4. For each workflow, click **Active** toggle to enable it
5. Add your Telegram credentials in n8n:
   - Settings → Credentials → New → Telegram API
   - Paste your bot token

---

## 5. SET UP GIT WEBHOOK (auto-deploy on push)

### GitHub
1. Go to your repo → Settings → Webhooks → Add webhook
2. Payload URL: `https://n8n.tracker.nexusrajan.com/webhook/deploy`
3. Content type: `application/json`
4. Secret: leave blank (n8n handles auth via basic auth)
5. Events: Just the push event
6. Click Add webhook

### Gitea (self-hosted)
1. Repo → Settings → Webhooks → Add webhook → Gitea
2. Target URL: `https://n8n.tracker.nexusrajan.com/webhook/deploy`
3. HTTP method: POST
4. Content type: `application/json`
5. Active: checked

**Test it:** Push a commit to main branch. You should receive a Telegram message within ~60 seconds.

---

## 6. AUTOMATED TENANT PROVISIONING

Instead of using the super-admin web panel, you can provision tenants via the n8n webhook:

```bash
# Provision a new tenant via HTTP (from anywhere)
curl -X POST https://n8n.tracker.nexusrajan.com/webhook/provision-tenant \
  -H "Content-Type: application/json" \
  -d '{
    "slug": "alphabeta",
    "company_name": "Alpha Beta Corp",
    "admin_email": "admin@alphabeta.com",
    "admin_password": "SecurePass@123"
  }'

# Response:
# {"success": true, "url": "https://alphabeta.tracker.nexusrajan.com", "slug": "alphabeta"}
```

n8n will:
1. Validate the input
2. Run the provisioning script (creates PostgreSQL DB + schema)
3. Send a welcome email to the admin with login URL + mobile app setup instructions
4. Send you a Telegram notification
5. Return the tenant URL in the API response

This means you can provision clients from your phone, from ERPNext, or from any system that can make an HTTP request.

---

## 7. WORKFLOW DETAILS

### 01 — Auto Deploy
- **Trigger:** GitHub/Gitea push webhook
- **Filter:** Only deploys when push is to `main` branch (ignores feature branches)
- **Steps:** git pull → docker compose build → docker compose up → health check → notify
- **On failure:** Telegram alert with the last 500 chars of error output

### 02 — Provision Tenant
- **Trigger:** POST webhook at `/webhook/provision-tenant`
- **Steps:** Validate → run provision script → send welcome email → Telegram notify
- **Email:** Sends full onboarding email with web URL + mobile app subdomain instructions

### 03 — Health Monitor
- **Trigger:** Every 5 minutes (cron)
- **Checks:** API health endpoint, all 5 containers running, disk < 85%, memory < 90%, SSL cert > 14 days
- **Alert:** Telegram message only on failure (silent when healthy to avoid spam)

### 04 — Daily Backup
- **Trigger:** 2:00 AM every day
- **Backs up:** All tenant databases (gzipped SQL dumps) + uploads volume (tar.gz)
- **Retention:** Deletes backups older than 30 days automatically
- **Location:** `/opt/tracker/backups/`
- **Report:** Telegram message with count of DBs backed up and file count

### 05 — SSL Renewal
- **Trigger:** Every Sunday at 3:00 AM
- **Steps:** `certbot renew --nginx` → reload Nginx
- **Note:** certbot only actually renews if cert is within 30 days of expiry, otherwise it's a no-op

### 06 — Build APK
- **Trigger:** POST webhook at `/webhook/build-apk`
- **Steps:** Triggers EAS CLI for both HR and Employee apps in parallel
- **Requirement:** `eas-cli` must be installed and configured on the server
- **Alternative:** Trigger manually from n8n web UI

### 07 — Docker Cleanup
- **Trigger:** Every Saturday at 4:00 AM
- **Steps:** `docker system prune -f` (removes images/containers older than 7 days) + volume prune
- **Report:** Telegram message with amount of space freed

---

## 8. ADDING SLACK INSTEAD OF (OR IN ADDITION TO) TELEGRAM

In each workflow, replace the **Telegram** node with an **HTTP Request** node:

```
Method: POST
URL: https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK
Body: {"text": "{{ $json.message }}"}
```

Or use n8n's built-in Slack node (add Slack credential in Settings → Credentials).

---

## 9. WEBHOOK URLS REFERENCE

| Workflow | Webhook URL |
|---|---|
| Deploy | `POST https://n8n.tracker.nexusrajan.com/webhook/deploy` |
| Provision tenant | `POST https://n8n.tracker.nexusrajan.com/webhook/provision-tenant` |
| Build APK | `POST https://n8n.tracker.nexusrajan.com/webhook/build-apk` |

---

## 10. TROUBLESHOOTING

**n8n won't start:**
```bash
docker logs tracker-n8n --tail 50
# Common issue: N8N_ENCRYPTION_KEY not set in .env
```

**Webhook not receiving pushes:**
```bash
# Test webhook manually
curl -X POST https://n8n.tracker.nexusrajan.com/webhook/deploy \
  -H "Content-Type: application/json" \
  -d '{"ref": "refs/heads/main", "commits": [{"message": "test"}]}'
```

**Script permission errors:**
```bash
chmod +x /opt/tracker/n8n/scripts/*.sh
```

**Docker socket permission denied:**
```bash
# n8n container needs Docker socket access
# Already configured in docker-compose.n8n.yml with user: root
docker restart tracker-n8n
```

**n8n execution timeout:**
Long deploy scripts can timeout. Increase in n8n Settings → Execution Timeout (default 3600s is fine).

---

© Copyright NEXUS RAJAN 2026 DJIBOUTI
