-- NEXUS RAJAN TRACKER PRO — Per-tenant database schema
-- Applied once when a new tenant database is created
-- © Copyright NEXUS RAJAN 2026 DJIBOUTI

-- Roles
CREATE TYPE user_role AS ENUM ('admin', 'manager', 'hr', 'supervisor', 'field_employee', 'customer');

-- Users (all people who log in within this tenant)
CREATE TABLE users (
    id              SERIAL PRIMARY KEY,
    email           VARCHAR(200) UNIQUE NOT NULL,
    hashed_pass     TEXT NOT NULL,
    full_name       VARCHAR(200) NOT NULL,
    role            user_role NOT NULL,
    phone           VARCHAR(30),
    department      VARCHAR(100),
    branch          VARCHAR(100),
    territory       VARCHAR(100),
    avatar_url      TEXT,
    language        VARCHAR(5) DEFAULT 'en',
    is_active       BOOLEAN DEFAULT TRUE,
    supervisor_id   INT REFERENCES users(id),
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Duty schedules (per employee, per day)
CREATE TABLE duty_schedules (
    id              SERIAL PRIMARY KEY,
    employee_id     INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    schedule_date   DATE NOT NULL,
    duty_type       VARCHAR(20) DEFAULT 'standard', -- standard|custom|half|off
    start_time      TIME,
    end_time        TIME,
    break_minutes   INT DEFAULT 60,
    grace_after_min INT DEFAULT 30,
    note            TEXT,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(employee_id, schedule_date)
);

-- GPS location pings
CREATE TABLE location_pings (
    id              BIGSERIAL PRIMARY KEY,
    employee_id     INT NOT NULL REFERENCES users(id),
    latitude        DECIMAL(10,7) NOT NULL,
    longitude       DECIMAL(10,7) NOT NULL,
    accuracy        DECIMAL(8,2),
    altitude        DECIMAL(8,2),
    speed           DECIMAL(8,2),
    battery_level   INT,
    gps_enabled     BOOLEAN DEFAULT TRUE,
    network_type    VARCHAR(20),
    phone_model     VARCHAR(100),
    recorded_at     TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_pings_employee_date ON location_pings(employee_id, recorded_at);
CREATE INDEX idx_pings_date ON location_pings(recorded_at);

-- Shifts (check-in / check-out — SEPARATE from GPS tracking)
CREATE TABLE shifts (
    id              SERIAL PRIMARY KEY,
    employee_id     INT NOT NULL REFERENCES users(id),
    checked_in_at   TIMESTAMPTZ,
    checked_out_at  TIMESTAMPTZ,
    checkin_lat     DECIMAL(10,7),
    checkin_lng     DECIMAL(10,7),
    checkout_lat    DECIMAL(10,7),
    checkout_lng    DECIMAL(10,7),
    total_km        DECIMAL(8,2) DEFAULT 0,
    total_minutes   INT DEFAULT 0,
    is_active       BOOLEAN DEFAULT FALSE,
    shift_date      DATE DEFAULT CURRENT_DATE,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_shifts_employee_date ON shifts(employee_id, shift_date);

-- Clients (companies visited by employees)
CREATE TABLE clients (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(200) NOT NULL,
    address         TEXT,
    latitude        DECIMAL(10,7),
    longitude       DECIMAL(10,7),
    geofence_radius INT DEFAULT 200,
    phone           VARCHAR(50),
    email           VARCHAR(200),
    contact_person  VARCHAR(200),
    notes           TEXT,
    is_active       BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Client visits
CREATE TABLE client_visits (
    id              SERIAL PRIMARY KEY,
    employee_id     INT NOT NULL REFERENCES users(id),
    client_id       INT NOT NULL REFERENCES clients(id),
    shift_id        INT REFERENCES shifts(id),
    checked_in_at   TIMESTAMPTZ DEFAULT NOW(),
    checked_out_at  TIMESTAMPTZ,
    checkin_lat     DECIMAL(10,7),
    checkin_lng     DECIMAL(10,7),
    checkout_lat    DECIMAL(10,7),
    checkout_lng    DECIMAL(10,7),
    rating          INT CHECK (rating BETWEEN 1 AND 5),
    notes           TEXT,
    signature_url   TEXT,
    is_active       BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_visits_employee ON client_visits(employee_id);
CREATE INDEX idx_visits_client ON client_visits(client_id);
CREATE INDEX idx_visits_date ON client_visits(checked_in_at);

-- Visit comments (timestamped, immutable after posting)
CREATE TABLE visit_comments (
    id              BIGSERIAL PRIMARY KEY,
    visit_id        INT NOT NULL REFERENCES client_visits(id) ON DELETE CASCADE,
    employee_id     INT NOT NULL REFERENCES users(id),
    content         TEXT NOT NULL,
    posted_at       TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_comments_visit ON visit_comments(visit_id);

-- Visit photos (GPS-tagged, timestamped)
CREATE TABLE visit_photos (
    id              BIGSERIAL PRIMARY KEY,
    visit_id        INT NOT NULL REFERENCES client_visits(id) ON DELETE CASCADE,
    employee_id     INT NOT NULL REFERENCES users(id),
    file_url        TEXT NOT NULL,
    caption         TEXT,
    latitude        DECIMAL(10,7),
    longitude       DECIMAL(10,7),
    captured_at     TIMESTAMPTZ DEFAULT NOW()
);

-- Materials delivered
CREATE TABLE material_deliveries (
    id              SERIAL PRIMARY KEY,
    visit_id        INT NOT NULL REFERENCES client_visits(id) ON DELETE CASCADE,
    employee_id     INT NOT NULL REFERENCES users(id),
    item_name       VARCHAR(200) NOT NULL,
    quantity        DECIMAL(10,2),
    unit            VARCHAR(50),
    created_at      TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_materials_visit ON material_deliveries(visit_id);
CREATE INDEX idx_materials_employee ON material_deliveries(employee_id);

-- Tasks
CREATE TYPE task_status AS ENUM ('open', 'in_progress', 'completed', 'cancelled');
CREATE TYPE task_priority AS ENUM ('low', 'medium', 'high');

CREATE TABLE tasks (
    id              SERIAL PRIMARY KEY,
    title           VARCHAR(500) NOT NULL,
    description     TEXT,
    status          task_status DEFAULT 'open',
    priority        task_priority DEFAULT 'medium',
    client_id       INT REFERENCES clients(id),
    due_date        DATE,
    is_recurring    BOOLEAN DEFAULT FALSE,
    recur_pattern   VARCHAR(50),
    created_by      INT REFERENCES users(id),
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Task assignments (many employees per task)
CREATE TABLE task_assignments (
    id              SERIAL PRIMARY KEY,
    task_id         INT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    employee_id     INT NOT NULL REFERENCES users(id),
    assigned_by     INT REFERENCES users(id),
    completed_at    TIMESTAMPTZ,
    UNIQUE(task_id, employee_id)
);

-- Task comments
CREATE TABLE task_comments (
    id              BIGSERIAL PRIMARY KEY,
    task_id         INT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    user_id         INT NOT NULL REFERENCES users(id),
    content         TEXT NOT NULL,
    posted_at       TIMESTAMPTZ DEFAULT NOW()
);

-- Alerts
CREATE TYPE alert_type AS ENUM ('gps_off', 'low_battery', 'geofence', 'inactivity', 'late_checkin', 'early_checkout', 'no_checkout');

CREATE TABLE alerts (
    id              BIGSERIAL PRIMARY KEY,
    employee_id     INT NOT NULL REFERENCES users(id),
    alert_type      alert_type NOT NULL,
    message         TEXT,
    is_read         BOOLEAN DEFAULT FALSE,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_alerts_employee ON alerts(employee_id, is_read);

-- HR notification preferences (per HR user)
CREATE TABLE hr_notif_settings (
    id                      SERIAL PRIMARY KEY,
    hr_user_id              INT NOT NULL REFERENCES users(id) ON DELETE CASCADE UNIQUE,
    notif_checkin           BOOLEAN DEFAULT TRUE,
    notif_checkout          BOOLEAN DEFAULT TRUE,
    notif_left_office       BOOLEAN DEFAULT TRUE,
    notif_arrival_client    BOOLEAN DEFAULT TRUE,
    notif_departure_client  BOOLEAN DEFAULT FALSE,
    notif_task_complete     BOOLEAN DEFAULT TRUE,
    notif_material_delivery BOOLEAN DEFAULT TRUE,
    updated_at              TIMESTAMPTZ DEFAULT NOW()
);

-- HR employee monitor list
CREATE TABLE hr_monitored_employees (
    hr_user_id   INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    employee_id  INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (hr_user_id, employee_id)
);

-- Customer portal users
CREATE TABLE customer_users (
    id           SERIAL PRIMARY KEY,
    client_id    INT NOT NULL REFERENCES clients(id),
    email        VARCHAR(200) UNIQUE NOT NULL,
    hashed_pass  TEXT NOT NULL,
    full_name    VARCHAR(200),
    language     VARCHAR(5) DEFAULT 'en',
    is_active    BOOLEAN DEFAULT TRUE,
    created_at   TIMESTAMPTZ DEFAULT NOW()
);
