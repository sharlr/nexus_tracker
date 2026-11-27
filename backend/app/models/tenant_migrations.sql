-- NEXUS RAJAN TRACKER PRO — idempotent tenant schema upgrades
-- Applied after tenant_schema.sql on new tenants, and to every existing tenant at API startup.
-- Every statement must be safe to run repeatedly.

-- Employee profile + per-user feature toggles
ALTER TABLE users ADD COLUMN IF NOT EXISTS designation   VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS feat_gps      BOOLEAN DEFAULT TRUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS feat_visits   BOOLEAN DEFAULT TRUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS feat_tasks    BOOLEAN DEFAULT TRUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS feat_geofence BOOLEAN DEFAULT TRUE;

-- Customer-requested tasks
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS requested_by_customer INT REFERENCES customer_users(id);

-- Task checklist
CREATE TABLE IF NOT EXISTS task_checklist (
    id        SERIAL PRIMARY KEY,
    task_id   INT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    item      TEXT NOT NULL,
    is_done   BOOLEAN DEFAULT FALSE,
    position  INT DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_checklist_task ON task_checklist(task_id);

-- Customers can comment on tasks (user_id NULL, customer_user_id set)
ALTER TABLE task_comments ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE task_comments ADD COLUMN IF NOT EXISTS customer_user_id INT REFERENCES customer_users(id);

-- Alert engine: remember which client geofence an employee was last inside
ALTER TABLE location_pings ADD COLUMN IF NOT EXISTS inside_client_id INT;

-- Employee gender (drives the walker icon in Route Replay playback)
ALTER TABLE users ADD COLUMN IF NOT EXISTS gender VARCHAR(10);
