# NEXUS RAJAN TRACKER PRO — Deployment Guide
## Ubuntu VPS · Alongside ERPNext + WordPress
**Server:** 187.124.176.238 · Ubuntu 26.04 LTS
**© Copyright NEXUS RAJAN 2026 DJIBOUTI**

---

## 1. EXISTING INFRASTRUCTURE OVERVIEW

Your server currently runs:
- **ERPNext v16** → Docker project `frappe_docker` → port **8080**
- **WordPress** → Docker project `shop1` → port **9000**
- **Host Nginx** → routes domains to containers on ports 8080/9000

The Tracker stack will:
- Run as a **separate Docker Compose project** in `/opt/tracker/`
- Use port **3080** internally (host Nginx proxies to it)
- Have its **own isolated Docker network** (`tracker_network`)
- Have its **own PostgreSQL** (separate from ERPNext MariaDB)
- **Not touch or affect** ERPNext or WordPress

---

## 2. DNS SETUP (Do first — takes time to propagate)

Add these records in your DNS provider:

```
tracker.nexusrajan.com         A    187.124.176.238
*.tracker.nexusrajan.com       A    187.124.176.238
admin.tracker.nexusrajan.com   A    187.124.176.238
```

The wildcard `*.tracker.nexusrajan.com` routes every client subdomain to your server.
Your Nginx will then read the subdomain and inject it as the tenant identifier.

---

## 3. SSL WILDCARD CERTIFICATE

Your existing ERPNext likely uses Certbot. Get a wildcard cert for the tracker domain:

```bash
# SSH into server
ssh root@187.124.176.238

# Install certbot if not present
apt install -y certbot python3-certbot-nginx

# Get wildcard cert (requires DNS challenge)
certbot certonly \
  --manual \
  --preferred-challenges dns \
  -d tracker.nexusrajan.com \
  -d "*.tracker.nexusrajan.com"
```

Follow the prompts — Certbot will ask you to add a TXT DNS record for verification.
After verification, your cert will be at:
- `/etc/letsencrypt/live/tracker.nexusrajan.com/fullchain.pem`
- `/etc/letsencrypt/live/tracker.nexusrajan.com/privkey.pem`

---

## 4. HOST NGINX — ADD TRACKER VHOST

Your host Nginx (the one listening on ports 80/443 on the Ubuntu machine) needs a new server block.
**Do NOT modify the ERPNext or WordPress blocks.**

```bash
cat > /etc/nginx/sites-available/tracker << 'NGINX'
# NEXUS RAJAN TRACKER PRO — Host Nginx entry point
# All *.tracker.nexusrajan.com requests → Tracker Docker stack on :3080

server {
    listen 80;
    server_name tracker.nexusrajan.com *.tracker.nexusrajan.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name tracker.nexusrajan.com *.tracker.nexusrajan.com;

    ssl_certificate /etc/letsencrypt/live/tracker.nexusrajan.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/tracker.nexusrajan.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    client_max_body_size 50M;

    location / {
        proxy_pass http://127.0.0.1:3080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }
}
NGINX

ln -s /etc/nginx/sites-available/tracker /etc/nginx/sites-enabled/tracker
nginx -t && systemctl reload nginx
```

---

## 5. DEPLOY THE TRACKER STACK

```bash
# Create directory
mkdir -p /opt/tracker
cd /opt/tracker

# Upload the project (from your local machine)
# Option A: SCP
scp -r /path/to/tracker/ root@187.124.176.238:/opt/tracker/

# Option B: Git (recommended for updates)
git clone https://github.com/your-org/nexus-tracker.git /opt/tracker/

# Create .env from template
cp .env.example .env
nano .env
```

Edit `.env` — fill in strong values:

```env
MASTER_DB_PASS=use_openssl_rand_hex_16_here
SECRET_KEY=use_openssl_rand_hex_32_here
SUPERADMIN_EMAIL=admin@nexusrajan.dj
SUPERADMIN_PASSWORD=your_secure_password_here
```

Generate secure values:
```bash
openssl rand -hex 16   # for MASTER_DB_PASS
openssl rand -hex 32   # for SECRET_KEY
```

```bash
# Build and start
docker compose up -d --build

# Check all services are running
docker compose ps

# Watch logs
docker compose logs -f tracker-api
```

Expected output — all four services should be `Up`:
```
tracker-api          Up (healthy)   8000/tcp
tracker-frontend     Up             80/tcp
tracker-postgres-master  Up (healthy)   5432/tcp
tracker-redis        Up             6379/tcp
tracker-nginx        Up             0.0.0.0:3080->80/tcp
```

---

## 6. FIRST BOOT — VERIFY

```bash
# Test health endpoint
curl http://127.0.0.1:3080/health
# Expected: {"status":"ok","app":"NEXUS RAJAN TRACKER PRO",...}

# Test super-admin login
curl -X POST http://127.0.0.1:3080/api/v1/auth/superadmin/login \
  -d "username=admin@nexusrajan.dj&password=YOUR_PASSWORD"
# Expected: {"access_token":"...","role":"superadmin",...}
```

Access the super-admin panel in your browser:
```
https://admin.tracker.nexusrajan.com/superadmin/login
```

---

## 7. CREATE YOUR FIRST TENANT (CLIENT)

**Via the super-admin web panel:**
1. Go to `https://admin.tracker.nexusrajan.com/superadmin/login`
2. Sign in with super-admin credentials
3. Click "New client"
4. Fill in: Company name, Subdomain (e.g. `alphacorp`), Admin email, Admin password
5. Upload company logo
6. Click Create

The system will:
- Create a new PostgreSQL database (`tracker_alphacorp`)
- Apply the full schema
- Create the first admin user
- Register the tenant

**The client can now access:**
```
https://alphacorp.tracker.nexusrajan.com/login
```

**Via API (for automation):**
```bash
# Get super-admin token first
TOKEN=$(curl -s -X POST http://127.0.0.1:3080/api/v1/auth/superadmin/login \
  -d "username=admin@nexusrajan.dj&password=YOUR_PASSWORD" | jq -r .access_token)

# Create tenant
curl -X POST http://127.0.0.1:3080/api/v1/superadmin/tenants \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "slug": "alphacorp",
    "company_name": "Alpha Corp",
    "admin_email": "admin@alphacorp.com",
    "admin_name": "Alpha Admin",
    "admin_password": "SecurePassword123",
    "plan": "professional",
    "max_employees": 100
  }'
```

---

## 8. CREATE EMPLOYEES IN A TENANT

The tenant admin logs in to `https://alphacorp.tracker.nexusrajan.com/login` and:

1. **Admin panel → Employees → New employee**
2. Fill: Name, Email, Role (field_employee / supervisor / hr / manager), Department, Branch
3. Set initial password
4. Go to **Employees → [name] → Duty Calendar** to set their duty schedule

Or via API (from tenant admin token):
```bash
# Get tenant admin token
TENANT_TOKEN=$(curl -s -X POST https://alphacorp.tracker.nexusrajan.com/api/v1/auth/login \
  -H "X-Tenant-Slug: alphacorp" \
  -d "username=admin@alphacorp.com&password=SecurePassword123" | jq -r .access_token)

# Create field employee
curl -X POST https://alphacorp.tracker.nexusrajan.com/api/v1/employees \
  -H "Authorization: Bearer $TENANT_TOKEN" \
  -H "X-Tenant-Slug: alphacorp" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "rajan@alphacorp.com",
    "full_name": "Rajan Kumar",
    "role": "field_employee",
    "password": "Employee@123",
    "department": "Sales",
    "branch": "Main Office"
  }'
```

---

## 9. MOBILE APP BUILD & DISTRIBUTION

**Prerequisites (on your development machine):**
```bash
npm install -g @expo/eas-cli
eas login
```

**HR App:**
```bash
cd /opt/tracker/mobile-hr
npm install
eas build -p android --profile preview
# Download APK from EAS dashboard → install on HR phones
```

**Employee App:**
```bash
cd /opt/tracker/mobile-employee
npm install
eas build -p android --profile preview
# Download APK from EAS dashboard → install on field employee phones
```

**First-time mobile app setup:**
1. Install the APK
2. App shows setup screen: "Enter your company subdomain"
3. User enters: `alphacorp` (just the slug, not the full URL)
4. App connects to `https://alphacorp.tracker.nexusrajan.com` and downloads branding
5. App is now locked to AlphaCorp forever (unless reinstalled)
6. User logs in with their email + password

---

## 10. DUTY SCHEDULE (CRITICAL — GPS TRACKING HOURS)

Every employee needs a duty schedule set **before the Employee App will track GPS**.

1. Admin panel → Employees → [Employee name] → Duty Calendar
2. Click "Fill whole month" for standard Mon-Fri 08:00-17:00
3. Click "Mark weekends off"
4. Customize any special days (half-day, custom hours, public holidays)

**The mobile app downloads the duty schedule on login** and caches it. The background GPS task reads the cached schedule and only records pings during the duty window.

For GPS to work:
- Employee must be within their duty window (start_time ≤ now ≤ end_time + grace_period)
- Employee must have granted Background Location permission to the Employee App
- Employee app must be installed (can be in background or screen off)

---

## 11. ONGOING OPERATIONS

**Add a new tenant:**
```bash
# Super-admin panel → New client
# Or use the API as shown in step 7
```

**Restart tracker (without affecting ERPNext or WordPress):**
```bash
cd /opt/tracker
docker compose restart
```

**Update tracker to new version:**
```bash
cd /opt/tracker
git pull
docker compose up -d --build
```

**View logs:**
```bash
docker compose logs -f tracker-api         # Backend logs
docker compose logs -f tracker-postgres-master  # DB logs
docker compose logs -f tracker-nginx       # Nginx logs
```

**Backup a tenant database:**
```bash
# Backup alphacorp's database
docker exec tracker-postgres-master pg_dump -U tracker_alphacorp tracker_alphacorp \
  > /opt/backups/alphacorp_$(date +%Y%m%d).sql
```

**Check disk usage:**
```bash
docker system df
du -sh /var/lib/docker/volumes/tracker_*
du -sh /opt/tracker/
```

---

## 12. RESOURCE USAGE ESTIMATE

Based on your server specs (8-core AMD EPYC, 31GB RAM, 387GB disk):

| Component | RAM | Disk |
|---|---|---|
| tracker-api (FastAPI) | ~200MB | — |
| tracker-postgres-master | ~100MB + data | ~1GB per tenant (10k pings/day) |
| tracker-redis | ~30MB | ~50MB |
| tracker-nginx | ~10MB | — |
| tracker-frontend | ~15MB | — |
| **Total** | ~355MB | ~2GB for 5 clients |

Your server has 29GB RAM available — the tracker adds less than 2% load.

---

## 13. TROUBLESHOOTING

**Tenant not found (404):**
- Check `X-Tenant-Slug` header is being sent
- Verify tenant slug exists in master DB: `SELECT slug FROM tenants;` in `tracker_master`
- Check tenant is active: `SELECT is_active FROM tenants WHERE slug='alphacorp';`

**GPS not recording:**
- Check employee has background location permission enabled on phone
- Check duty schedule is set for today
- Check app logs: `adb logcat | grep "[GPS]"`
- Check pings in DB: `SELECT * FROM location_pings WHERE employee_id=X ORDER BY recorded_at DESC LIMIT 10;`

**Cannot connect to tenant subdomain:**
- Verify DNS propagated: `dig alphacorp.tracker.nexusrajan.com`
- Verify host Nginx is routing port 3080: `curl -H "Host: alphacorp.tracker.nexusrajan.com" http://127.0.0.1:3080/health`
- Check tracker-nginx is up: `docker compose ps tracker-nginx`

**SSL certificate errors:**
- Renew: `certbot renew --nginx`
- Check expiry: `certbot certificates`

---

© Copyright NEXUS RAJAN 2026 DJIBOUTI
