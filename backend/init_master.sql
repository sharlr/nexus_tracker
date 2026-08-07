-- NEXUS RAJAN TRACKER PRO — Master database bootstrap
-- © Copyright NEXUS RAJAN 2026 DJIBOUTI

CREATE TABLE IF NOT EXISTS tenants (
    id          SERIAL PRIMARY KEY,
    slug        VARCHAR(60) UNIQUE NOT NULL,
    name        VARCHAR(200) NOT NULL,
    db_name     VARCHAR(100) UNIQUE NOT NULL,
    db_user     VARCHAR(100) UNIQUE NOT NULL,
    db_pass     VARCHAR(200) NOT NULL,
    logo_url    TEXT,
    is_active   BOOLEAN DEFAULT TRUE,
    plan        VARCHAR(50) DEFAULT 'starter',
    max_employees INT DEFAULT 50,
    created_at  TIMESTAMP DEFAULT NOW(),
    expires_at  TIMESTAMP
);

CREATE TABLE IF NOT EXISTS super_admins (
    id          SERIAL PRIMARY KEY,
    email       VARCHAR(200) UNIQUE NOT NULL,
    hashed_pass TEXT NOT NULL,
    full_name   VARCHAR(200),
    is_active   BOOLEAN DEFAULT TRUE,
    created_at  TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS billing_events (
    id          SERIAL PRIMARY KEY,
    tenant_id   INT REFERENCES tenants(id),
    event_type  VARCHAR(50),
    amount      NUMERIC(10,2),
    currency    VARCHAR(10) DEFAULT 'USD',
    description TEXT,
    created_at  TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tenants_slug ON tenants(slug);
CREATE INDEX IF NOT EXISTS idx_billing_tenant ON billing_events(tenant_id);
