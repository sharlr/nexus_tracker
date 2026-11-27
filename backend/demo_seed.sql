-- NEXUS RAJAN TRACKER PRO — demo data for the "demo" tenant (database tracker_demo)
-- Re-runnable: wipes everything in the tenant except the company admin account (the first admin user,
-- whatever its email), then regenerates. All demo users get the password demo1234.
-- the last 7 days (today included) around Djibouti City. All demo users: password demo1234.
-- Run: docker compose exec -T tracker-postgres-master psql -U tracker_master -d tracker_demo -f - < backend/demo_seed.sql
\set ON_ERROR_STOP on
SET TIME ZONE 'UTC';
BEGIN;

TRUNCATE alerts, task_comments, task_assignments, tasks, material_deliveries, visit_photos,
         visit_comments, client_visits, customer_users, clients, shifts, location_pings,
         duty_schedules, hr_monitored_employees, hr_notif_settings RESTART IDENTITY CASCADE;
-- bcrypt hashes generated in the database ($2a$, accepted by the API's passlib bcrypt)
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TEMP TABLE demo_keep AS SELECT min(id) AS id FROM users WHERE role = 'admin';
DO $$ BEGIN
  IF (SELECT id FROM demo_keep) IS NULL THEN RAISE EXCEPTION 'This company has no admin user'; END IF;
END $$;
DELETE FROM users WHERE id <> (SELECT id FROM demo_keep);
SELECT setval('users_id_seq', (SELECT max(id) FROM users));

-- ── Users ────────────────────────────────────────────────────────────────
INSERT INTO users (email, hashed_pass, full_name, role, phone, department, branch, territory, language)
SELECT v.email, crypt('demo1234', gen_salt('bf', 10)), v.name, v.role::user_role,
       v.phone, v.dept, 'Djibouti HQ', v.terr, v.lang
FROM (VALUES
  ('manager@demo.local',    'Amina Hassan',     'manager',    '+253 77 10 10 01', 'Operations', NULL,        'en'),
  ('hr@demo.local',         'Fatouma Ali',      'hr',         '+253 77 10 10 02', 'HR',         NULL,        'fr'),
  ('sup.north@demo.local',  'Omar Daher',       'supervisor', '+253 77 10 10 03', 'Sales',      'North',     'en'),
  ('sup.south@demo.local',  'Hodan Abdillahi',  'supervisor', '+253 77 10 10 04', 'Service',    'South',     'en'),
  ('ahmed@demo.local',      'Ahmed Robleh',     'field_employee', '+253 77 20 20 01', 'Sales',   'North', 'en'),
  ('ismail@demo.local',     'Ismail Guelleh',   'field_employee', '+253 77 20 20 02', 'Sales',   'North', 'fr'),
  ('kadra@demo.local',      'Kadra Moussa',     'field_employee', '+253 77 20 20 03', 'Sales',   'North', 'en'),
  ('yacin@demo.local',      'Yacin Farah',      'field_employee', '+253 77 20 20 04', 'Sales',   'North', 'en'),
  ('samira@demo.local',     'Samira Houmed',    'field_employee', '+253 77 20 20 05', 'Service', 'South', 'fr'),
  ('abdi@demo.local',       'Abdi Warsama',     'field_employee', '+253 77 20 20 06', 'Service', 'South', 'en'),
  ('nasra@demo.local',      'Nasra Elmi',       'field_employee', '+253 77 20 20 07', 'Service', 'South', 'en'),
  ('moussa@demo.local',     'Moussa Bouh',      'field_employee', '+253 77 20 20 08', 'Service', 'South', 'en')
) AS v(email, name, role, phone, dept, terr, lang);

UPDATE users SET gender = CASE WHEN email IN ('manager@demo.local','hr@demo.local','sup.south@demo.local','kadra@demo.local',
                                               'samira@demo.local','nasra@demo.local') THEN 'female' ELSE 'male' END
WHERE id <> (SELECT id FROM demo_keep);

UPDATE users e SET supervisor_id = s.id FROM users s
WHERE e.role='field_employee' AND s.role='supervisor' AND s.territory = e.territory;

-- ── Clients (fictional businesses, real Djibouti City districts) ─────────
INSERT INTO clients (name, address, latitude, longitude, geofence_radius, phone, email, contact_person, notes) VALUES
  ('Red Sea Cargo Services',   'Zone Portuaire, Djibouti',        11.6005, 43.1365, 250, '+253 21 35 00 01', 'ops@redseacargo.example',   'Mohamed Ibrahim', 'Delivery dock at gate 3'),
  ('Plateau Pharmacy',         'Plateau du Serpent, Djibouti',    11.5960, 43.1540, 150, '+253 21 35 00 02', 'contact@plateaupharm.example', 'Dr. Hawa Said', 'Visit before 11:00'),
  ('Heron Hotel & Suites',     'Héron, Djibouti',                 11.5915, 43.1610, 200, '+253 21 35 00 03', 'fm@heronhotel.example',     'Ali Mahamoud', 'Ask for facilities manager'),
  ('Marché Central Wholesale', 'Quartier 1, Djibouti',            11.5880, 43.1450, 150, '+253 21 35 00 04', 'sales@mcwholesale.example', 'Zahra Osman', NULL),
  ('Balbala Building Supplies','Balbala, Djibouti',               11.5585, 43.1050, 300, '+253 21 35 00 05', 'info@balbalabuild.example', 'Hassan Djama', 'Large yard, park inside'),
  ('Haramous Telecom Shop',    'Haramous, Djibouti',              11.5770, 43.1770, 150, '+253 21 35 00 06', 'shop@haramoustel.example',  'Idriss Aden', NULL),
  ('Gabode Auto Parts',        'Gabode, Djibouti',                11.5700, 43.1400, 200, '+253 21 35 00 07', 'parts@gabodeauto.example',  'Ayan Youssouf', 'Closed 13:00-15:00'),
  ('Arhiba Medical Clinic',    'Arhiba, Djibouti',                11.5810, 43.1300, 200, '+253 21 35 00 08', 'admin@arhibaclinic.example','Dr. Kenadid Ali', 'Monthly supply contract'),
  ('Ambouli Fresh Foods',      'Ambouli, Djibouti',               11.5640, 43.1250, 200, '+253 21 35 00 09', 'orders@amboulifresh.example','Roda Ahmed', NULL),
  ('PK12 Logistics Park',      'PK12, Djibouti',                  11.5480, 43.0900, 400, '+253 21 35 00 10', 'gate@pk12park.example',     'Abdourahman Omar', 'Badge needed at entrance'),
  ('Salines Office Center',    'Salines Ouest, Djibouti',         11.5990, 43.1260, 150, '+253 21 35 00 11', 'reception@salinesoc.example','Deka Farah', NULL),
  ('Doraleh Energy Depot',     'Doraleh, Djibouti',               11.5900, 43.0750, 500, '+253 21 35 00 12', 'safety@doraleh.example',    'Ilyas Hassan', 'Safety briefing required');

-- ── Duty schedules: 7 days back, 7 ahead (Friday off, Thursday half day; today always a full day for the live demo) ─
INSERT INTO duty_schedules (employee_id, schedule_date, duty_type, start_time, end_time, break_minutes, note)
SELECT u.id, d.day, d.kind,
       CASE WHEN d.kind = 'off' THEN NULL ELSE time '08:00' END,
       CASE d.kind WHEN 'off' THEN NULL WHEN 'half' THEN time '13:00' ELSE time '17:00' END,
       CASE WHEN d.kind = 'standard' THEN 60 ELSE 0 END,
       CASE WHEN d.kind = 'off' THEN 'Weekend' END
FROM users u,
     (SELECT g::date AS day,
             CASE WHEN g::date = current_date THEN 'standard'
                  WHEN extract(dow FROM g) = 5 THEN 'off'
                  WHEN extract(dow FROM g) = 4 THEN 'half' ELSE 'standard' END AS kind
      FROM generate_series(current_date-7, current_date+7, interval '1 day') g) d
WHERE u.role IN ('field_employee','supervisor');

-- ── Shifts, GPS route pings, visits, comments, materials, alerts ─────────
CREATE FUNCTION pg_temp.ping(eid int, lat float8, lng float8, t timestamptz, batt float8, spd float8, gps boolean)
RETURNS void LANGUAGE sql AS $f$
  INSERT INTO location_pings (employee_id, latitude, longitude, accuracy, speed, battery_level, gps_enabled, network_type, phone_model, recorded_at)
  VALUES (eid, lat, lng, CASE WHEN gps THEN 5 + random()*15 ELSE 0 END, spd, greatest(1, round(batt)), gps,
          (ARRAY['4G','4G','4G','3G','WIFI'])[1+floor(random()*5)::int],
          (ARRAY['Samsung Galaxy A54','Tecno Camon 20','Xiaomi Redmi Note 12','iPhone 13'])[1+(eid % 4)], t);
$f$;

DO $$
DECLARE
  hq_lat numeric := 11.5952; hq_lng numeric := 43.1465;   -- company office
  emp record; cl record; d date; t timestamptz; shift_end timestamptz;
  sid int; vid int; i int; steps int; late_min int;
  plat numeric; plng numeric; lat numeric; lng numeric; batt numeric; drain numeric;
  km numeric; low_batt_sent boolean; gps_ok boolean;
  notes text[] := ARRAY['Restocked shelves, client satisfied','Discussed new price list','Collected payment for last invoice',
                        'Installed replacement unit','Client requested follow-up next week','Order placed for next month',
                        'Checked inventory levels','Resolved complaint about late delivery'];
  comments text[] := ARRAY['Arrived, waiting for contact person','Manager not available, met deputy','Signed delivery note received',
                           'Photos of display taken','Client wants a quote for 50 more units','Parking difficult, 10 min delay'];
  items text[] := ARRAY['Water cartons','Printer toner','Cleaning supplies','Spare parts kit','Promo brochures','Safety helmets'];
  units text[] := ARRAY['box','pcs','kit','pack'];
BEGIN
  PERFORM setseed(0.42);
  FOR emp IN SELECT id, full_name FROM users WHERE role='field_employee' ORDER BY id LOOP
    FOR d IN SELECT g::date FROM generate_series(current_date-6, current_date, interval '1 day') g LOOP
      CONTINUE WHEN extract(dow FROM d) = 5 AND d <> current_date;  -- Friday weekend (today always works, for live demo)
      CONTINUE WHEN d = current_date AND emp.id % 6 = 0;        -- one employee absent today

      late_min := CASE WHEN random() < 0.15 THEN 35 + floor(random()*40) ELSE floor(random()*15) END;
      t := d + time '05:00' + late_min * interval '1 minute';   -- 08:00 Djibouti time (UTC+3)
      shift_end := d + CASE WHEN extract(dow FROM d)=4 THEN time '10:00' ELSE time '14:00' END
                     + floor(random()*30) * interval '1 minute';
      IF random() < 0.08 THEN shift_end := shift_end - interval '75 min'; END IF;  -- occasional early leave

      INSERT INTO shifts (employee_id, checked_in_at, checkin_lat, checkin_lng, is_active, shift_date)
      VALUES (emp.id, t, hq_lat, hq_lng, FALSE, d) RETURNING id INTO sid;
      IF late_min > 30 THEN
        INSERT INTO alerts (employee_id, alert_type, message, created_at)
        VALUES (emp.id, 'late_checkin', format('%s checked in %s minutes late', emp.full_name, late_min), t);
      END IF;

      plat := hq_lat; plng := hq_lng; km := 0; low_batt_sent := FALSE;
      batt := 88 + random()*12;
      drain := CASE WHEN emp.id % 4 = 0 THEN 1.4 ELSE 0.3 END;   -- one phone with a bad battery
      PERFORM pg_temp.ping(emp.id, plat, plng, t, batt, 0, TRUE);

      FOR cl IN SELECT * FROM clients ORDER BY random() LIMIT (CASE WHEN extract(dow FROM d)=4 THEN 2 ELSE 3 + floor(random()*2)::int END) LOOP
        EXIT WHEN t > shift_end - interval '45 min';
        -- drive to client: pings every 2 min along a jittered straight line
        steps := 6 + floor(random()*6)::int;
        gps_ok := NOT (emp.id % 5 = 1 AND random() < 0.25);      -- someone sometimes turns GPS off while driving
        FOR i IN 1..steps LOOP
          t := t + interval '2 min';
          lat := plat + (cl.latitude - plat) * i / steps + (random()-0.5)*0.0008;
          lng := plng + (cl.longitude - plng) * i / steps + (random()-0.5)*0.0008;
          batt := batt - drain;
          IF NOT gps_ok AND i BETWEEN 2 AND steps-1 THEN
            IF i = 2 THEN
              INSERT INTO alerts (employee_id, alert_type, message, created_at)
              VALUES (emp.id, 'gps_off', format('GPS disabled on %s''s phone', emp.full_name), t);
            END IF;
            PERFORM pg_temp.ping(emp.id, plat, plng, t, batt, 0, FALSE);
            CONTINUE;
          END IF;
          km := km + 111.32 * sqrt((lat-plat)^2 + ((lng-plng)*cos(radians(lat)))^2);
          PERFORM pg_temp.ping(emp.id, lat, lng, t, batt, 15 + random()*35, TRUE);
          plat := lat; plng := lng;
        END LOOP;
        IF batt < 20 AND NOT low_batt_sent THEN
          INSERT INTO alerts (employee_id, alert_type, message, created_at)
          VALUES (emp.id, 'low_battery', format('%s battery at %s%%', emp.full_name, round(batt)), t);
          low_batt_sent := TRUE;
        END IF;
        IF batt < 15 THEN batt := 95; END IF;                    -- charged in the car

        -- visit: check in, stay 25-60 min, pings every 5 min inside the geofence
        INSERT INTO client_visits (employee_id, client_id, shift_id, checked_in_at, checkin_lat, checkin_lng, notes, is_active)
        VALUES (emp.id, cl.id, sid, t, cl.latitude + (random()-0.5)*0.0005, cl.longitude + (random()-0.5)*0.0005,
                notes[1 + floor(random()*array_length(notes,1))::int], FALSE)
        RETURNING id INTO vid;
        FOR i IN 1..(5 + floor(random()*8)::int) LOOP
          t := t + interval '5 min'; batt := batt - drain/2;
          PERFORM pg_temp.ping(emp.id, cl.latitude + (random()-0.5)*0.0006, cl.longitude + (random()-0.5)*0.0006, t, batt, random(), TRUE);
          IF i <= 2 AND random() < 0.5 THEN
            INSERT INTO visit_comments (visit_id, employee_id, content, posted_at)
            VALUES (vid, emp.id, comments[1 + floor(random()*array_length(comments,1))::int], t);
          END IF;
        END LOOP;
        IF random() < 0.06 THEN
          INSERT INTO alerts (employee_id, alert_type, message, created_at)
          VALUES (emp.id, 'inactivity', format('%s stationary for over 45 minutes at %s', emp.full_name, cl.name), t);
        END IF;
        INSERT INTO material_deliveries (visit_id, employee_id, item_name, quantity, unit, created_at)
        SELECT vid, emp.id, items[1 + floor(random()*array_length(items,1))::int], 1 + floor(random()*20), units[1 + floor(random()*4)::int], t
        FROM generate_series(1, floor(random()*3)::int);
        UPDATE client_visits SET checked_out_at = t,
               checkout_lat = cl.latitude + (random()-0.5)*0.0005, checkout_lng = cl.longitude + (random()-0.5)*0.0005,
               rating = CASE WHEN random() < 0.85 THEN 3 + floor(random()*3)::int END
        WHERE id = vid;
        plat := cl.latitude; plng := cl.longitude;
      END LOOP;

      IF random() < 0.05 THEN
        INSERT INTO alerts (employee_id, alert_type, message, created_at)
        VALUES (emp.id, 'geofence', format('%s left the assigned territory', emp.full_name), t + interval '3 min');
      END IF;

      -- drive back to office and check out
      steps := 8;
      FOR i IN 1..steps LOOP
        t := t + interval '2 min';
        lat := plat + (hq_lat - plat) * i / steps + (random()-0.5)*0.0008;
        lng := plng + (hq_lng - plng) * i / steps + (random()-0.5)*0.0008;
        km := km + 111.32 * sqrt((lat-plat)^2 + ((lng-plng)*cos(radians(lat)))^2);
        batt := batt - drain;
        PERFORM pg_temp.ping(emp.id, lat, lng, t, batt, 20 + random()*30, TRUE);
        plat := lat; plng := lng;
      END LOOP;
      t := greatest(t, shift_end);

      IF d < current_date AND random() < 0.05 THEN               -- forgot to check out
        UPDATE shifts SET total_km = round(km, 2) WHERE id = sid;
        INSERT INTO alerts (employee_id, alert_type, message, created_at)
        VALUES (emp.id, 'no_checkout', format('%s did not check out', emp.full_name), d + time '16:00');
      ELSE
        UPDATE shifts SET checked_out_at = t, checkout_lat = hq_lat, checkout_lng = hq_lng,
               total_km = round(km, 2), total_minutes = extract(epoch FROM t - checked_in_at)/60
        WHERE id = sid;
        IF t < d + time '13:30' AND extract(dow FROM d) <> 4 THEN
          INSERT INTO alerts (employee_id, alert_type, message, created_at)
          VALUES (emp.id, 'early_checkout', format('%s checked out early', emp.full_name), t);
        END IF;
      END IF;
    END LOOP;

    IF emp.id % 6 = 0 THEN
      INSERT INTO alerts (employee_id, alert_type, message, created_at)
      VALUES (emp.id, 'late_checkin', format('%s has not checked in today', emp.full_name), current_date + time '05:45');
    END IF;
  END LOOP;
END $$;

-- Today: cut everything at "now" so the live map, active shifts and in-progress visits look real
DELETE FROM location_pings WHERE recorded_at > now();
DELETE FROM material_deliveries WHERE created_at > now();
DELETE FROM visit_comments WHERE posted_at > now();
DELETE FROM client_visits WHERE checked_in_at > now();
DELETE FROM alerts WHERE created_at > now();
DELETE FROM shifts WHERE checked_in_at > now();
UPDATE client_visits SET checked_out_at = NULL, checkout_lat = NULL, checkout_lng = NULL, rating = NULL, is_active = TRUE
WHERE checked_out_at > now();
UPDATE shifts s SET checked_out_at = NULL, checkout_lat = NULL, checkout_lng = NULL, total_minutes = 0, is_active = TRUE,
       total_km = (SELECT round(coalesce(sum(111.32 * sqrt((p.latitude - p.prev_lat)^2 + ((p.longitude - p.prev_lng)*cos(radians(p.latitude)))^2)), 0)::numeric, 2)
                   FROM (SELECT latitude, longitude, lag(latitude) OVER w AS prev_lat, lag(longitude) OVER w AS prev_lng
                         FROM location_pings WHERE employee_id = s.employee_id AND recorded_at >= s.checked_in_at
                         WINDOW w AS (ORDER BY recorded_at)) p WHERE p.prev_lat IS NOT NULL)
WHERE checked_out_at > now();

-- Older alerts are already read
UPDATE alerts SET is_read = TRUE WHERE created_at < current_date - 1;

-- ── Tasks ────────────────────────────────────────────────────────────────
INSERT INTO tasks (title, description, status, priority, client_id, due_date, is_recurring, recur_pattern, created_by, created_at)
SELECT v.title, v.descr, v.status::task_status, v.prio::task_priority,
       (SELECT id FROM clients WHERE name = v.client), current_date + v.due,
       v.recur IS NOT NULL, v.recur, (SELECT id FROM users WHERE email = v.by), now() - (v.age || ' days')::interval
FROM (VALUES
  ('Monthly stock check',            'Count all stock on display and report shortages', 'open',        'medium', 'Plateau Pharmacy',         3, 'monthly', 'manager@demo.local',   2),
  ('Deliver new price list',         'Hand over the 2027 price list and get it signed', 'in_progress', 'high',   'Marché Central Wholesale', 1, NULL,      'sup.north@demo.local', 4),
  ('Replace faulty AC unit',         'Room 204 unit, spare part in van',                'open',        'high',   'Heron Hotel & Suites',     0, NULL,      'sup.south@demo.local', 1),
  ('Collect overdue payment',        'Invoice INV-2026-118, 45 000 DJF',               'in_progress', 'high',   'Gabode Auto Parts',       -1, NULL,      'manager@demo.local',   6),
  ('Install demo display stand',     NULL,                                             'completed',   'medium', 'Haramous Telecom Shop',   -3, NULL,      'sup.north@demo.local', 8),
  ('Safety audit walkthrough',       'Bring helmets and the checklist form',            'open',        'medium', 'Doraleh Energy Depot',     5, NULL,      'manager@demo.local',   1),
  ('Weekly delivery round',          'Standard weekly drop-off',                        'open',        'low',    'Ambouli Fresh Foods',      2, 'weekly',  'sup.south@demo.local', 3),
  ('Quote for 50 units',             'Client asked during last visit',                  'completed',   'medium', 'Balbala Building Supplies',-2, NULL,      'sup.north@demo.local', 5),
  ('Train reception staff on app',   NULL,                                             'cancelled',   'low',    'Salines Office Center',   -4, NULL,      'manager@demo.local',   9),
  ('Medical supply restock',         'Gloves, masks, sanitiser',                        'completed',   'high',   'Arhiba Medical Clinic',   -1, 'monthly', 'sup.south@demo.local', 6),
  ('Badge renewal at gate',          'Badges expire end of month',                      'open',        'low',    'PK12 Logistics Park',      7, NULL,      'hr@demo.local',        2),
  ('Container damage inspection',    'Photos required for insurance claim',             'in_progress', 'high',   'Red Sea Cargo Services',   0, NULL,      'manager@demo.local',   2),
  ('Update client contact details',  NULL,                                             'open',        'low',    NULL,                       6, NULL,      'hr@demo.local',        1),
  ('Daily van inspection',           'Tyres, oil, lights before leaving the office',    'open',        'medium', NULL,                       0, 'daily',   'sup.south@demo.local', 10),
  ('Customer satisfaction survey',   'Ask 5 questions and log answers',                 'completed',   'low',    'Plateau Pharmacy',        -5, NULL,      'manager@demo.local',  12)
) AS v(title, descr, status, prio, client, due, recur, by, age);

INSERT INTO task_assignments (task_id, employee_id, assigned_by, completed_at)
SELECT t.id, e.id, t.created_by, CASE WHEN t.status = 'completed' THEN t.created_at + interval '2 days' END
FROM tasks t
CROSS JOIN LATERAL (SELECT id, row_number() OVER (ORDER BY md5(t.id::text || id::text)) AS rn
                    FROM users WHERE role='field_employee') e
WHERE e.rn <= 1 + t.id % 3;

INSERT INTO task_comments (task_id, user_id, content, posted_at)
SELECT t.id, a.employee_id, c.txt, t.created_at + c.off
FROM tasks t JOIN LATERAL (SELECT employee_id FROM task_assignments WHERE task_id = t.id LIMIT 1) a ON TRUE
CROSS JOIN (VALUES ('Started on this', interval '3 hours'), ('Waiting on client confirmation', interval '1 day')) c(txt, off)
WHERE t.status IN ('in_progress', 'completed');
INSERT INTO task_comments (task_id, user_id, content, posted_at)
SELECT id, created_by, 'Done, thanks team', created_at + interval '2 days' FROM tasks WHERE status = 'completed';

-- ── HR settings and monitored team ───────────────────────────────────────
INSERT INTO hr_notif_settings (hr_user_id) SELECT id FROM users WHERE role IN ('hr','manager');
INSERT INTO hr_monitored_employees (hr_user_id, employee_id)
SELECT h.id, e.id FROM users h, users e WHERE h.role = 'hr' AND e.role = 'field_employee';

-- ── Customer portal users ────────────────────────────────────────────────
INSERT INTO customer_users (client_id, email, hashed_pass, full_name)
SELECT c.id, v.email, crypt('demo1234', gen_salt('bf', 10)), v.name
FROM (VALUES ('Heron Hotel & Suites', 'heron@customer.local', 'Ali Mahamoud'),
             ('Plateau Pharmacy',     'pharmacy@customer.local', 'Dr. Hawa Said')) v(client, email, name)
JOIN clients c ON c.name = v.client;

-- ── Task checklists ──────────────────────────────────────────────────────
INSERT INTO task_checklist (task_id, item, is_done, position)
SELECT t.id, v.item, v.done OR t.status = 'completed', v.pos
FROM tasks t JOIN (VALUES
  ('Deliver new price list',      'Print 2027 price list', TRUE, 0),
  ('Deliver new price list',      'Walk manager through changes', TRUE, 1),
  ('Deliver new price list',      'Get signature on acknowledgement', FALSE, 2),
  ('Deliver new price list',      'Upload signed copy', FALSE, 3),
  ('Replace faulty AC unit',      'Isolate power', FALSE, 0),
  ('Replace faulty AC unit',      'Swap compressor', FALSE, 1),
  ('Replace faulty AC unit',      'Test cooling for 30 min', FALSE, 2),
  ('Container damage inspection', 'Photograph all four sides', TRUE, 0),
  ('Container damage inspection', 'Measure dents', FALSE, 1),
  ('Container damage inspection', 'Send report to insurer', FALSE, 2),
  ('Safety audit walkthrough',    'Brief team on site rules', FALSE, 0),
  ('Safety audit walkthrough',    'Complete checklist form', FALSE, 1),
  ('Medical supply restock',      'Gloves', TRUE, 0),
  ('Medical supply restock',      'Masks', TRUE, 1),
  ('Medical supply restock',      'Sanitiser', TRUE, 2)
) AS v(title, item, done, pos) ON v.title = t.title;

-- ── Customer-requested tasks with a customer ↔ staff comment thread ──────
INSERT INTO tasks (title, description, status, priority, client_id, due_date, requested_by_customer, created_at)
SELECT 'Service cooling unit — Level 2', 'Guests complaining the corridor on Level 2 is warm.', 'in_progress', 'high',
       cu.client_id, current_date + 1, cu.id, now() - interval '1 day'
FROM customer_users cu WHERE cu.email = 'heron@customer.local';
INSERT INTO tasks (title, description, status, priority, client_id, due_date, requested_by_customer, created_at)
SELECT 'Quarterly stock review', 'Please review expiry dates on the shelf stock.', 'open', 'medium',
       cu.client_id, current_date + 4, cu.id, now() - interval '3 hours'
FROM customer_users cu WHERE cu.email = 'pharmacy@customer.local';

INSERT INTO task_assignments (task_id, employee_id, assigned_by)
SELECT t.id, u.id, (SELECT id FROM users WHERE email = 'sup.south@demo.local')
FROM tasks t, users u
WHERE t.title = 'Service cooling unit — Level 2' AND u.email IN ('samira@demo.local', 'abdi@demo.local');
INSERT INTO task_checklist (task_id, item, is_done, position)
SELECT t.id, v.item, v.done, v.pos FROM tasks t,
  (VALUES ('Inspect unit', TRUE, 0), ('Replace air filter', TRUE, 1), ('Refrigerant top-up', FALSE, 2), ('Customer sign-off', FALSE, 3)) v(item, done, pos)
WHERE t.title = 'Service cooling unit — Level 2';

INSERT INTO task_comments (task_id, user_id, customer_user_id, content, posted_at)
SELECT t.id, v.uid, v.cuid, v.content, t.created_at + v.off
FROM tasks t, (VALUES
  (NULL::int, (SELECT id FROM customer_users WHERE email = 'heron@customer.local'), 'Please prioritise the cooling unit on Level 2.', interval '10 minutes'),
  ((SELECT id FROM users WHERE email = 'sup.south@demo.local'), NULL::int, 'Noted. Samira and Abdi will be there by 10 AM.', interval '50 minutes'),
  ((SELECT id FROM users WHERE email = 'samira@demo.local'), NULL::int, 'On the way. ETA 45 minutes.', interval '20 hours'),
  ((SELECT id FROM users WHERE email = 'abdi@demo.local'), NULL::int, 'Filter replaced. Starting refrigerant top-up.', interval '22 hours')
) v(uid, cuid, content, off)
WHERE t.title = 'Service cooling unit — Level 2' AND t.created_at + v.off < now();

COMMIT;

-- Summary
SELECT 'users' AS what, count(*) FROM users UNION ALL SELECT 'clients', count(*) FROM clients
UNION ALL SELECT 'shifts', count(*) FROM shifts UNION ALL SELECT 'active shifts now', count(*) FROM shifts WHERE is_active
UNION ALL SELECT 'gps pings', count(*) FROM location_pings UNION ALL SELECT 'visits', count(*) FROM client_visits
UNION ALL SELECT 'visit comments', count(*) FROM visit_comments UNION ALL SELECT 'materials', count(*) FROM material_deliveries
UNION ALL SELECT 'tasks', count(*) FROM tasks UNION ALL SELECT 'task assignments', count(*) FROM task_assignments
UNION ALL SELECT 'alerts', count(*) FROM alerts UNION ALL SELECT 'duty schedules', count(*) FROM duty_schedules;
SELECT alert_type, count(*) FROM alerts GROUP BY 1 ORDER BY 1;
