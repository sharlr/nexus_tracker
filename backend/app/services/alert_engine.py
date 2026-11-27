# NEXUS RAJAN TRACKER PRO — Alert engine
# Ping-time rules (GPS off, low battery, geofence entry), shift rules (late check-in,
# early check-out) and a 5-minute scheduler (inactivity, no check-out).
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
import asyncio
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import asyncpg
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from ..core.config import settings

LOW_BATTERY = 15          # percent
LATE_GRACE_MIN = 15       # minutes after duty start before a check-in counts as late
EARLY_GRACE_MIN = 15      # minutes before duty end before a check-out counts as early
INACTIVITY_MIN = 60       # active shift with no ping for this long
SCHEDULER_SECONDS = 300


def local_now() -> datetime:
    return datetime.now(ZoneInfo(settings.LOCAL_TZ))


def ping_alerts(name: str, prev: dict | None, gps_enabled: bool, battery: int | None,
                inside: dict | None, geofence_on: bool) -> list[tuple[str, str]]:
    """Pure rules for one incoming ping. prev = previous ping of the same employee (or None)."""
    out = []
    if gps_enabled is False and (prev is None or prev.get("gps_enabled") is not False):
        out.append(("gps_off", f"{name} has GPS disabled"))
    if battery is not None and battery <= LOW_BATTERY:
        prev_batt = prev.get("battery_level") if prev else None
        if prev_batt is None or prev_batt > LOW_BATTERY:
            out.append(("low_battery", f"{name}'s battery at {battery}%"))
    if geofence_on and inside and (prev is None or prev.get("inside_client_id") != inside["id"]):
        out.append(("geofence", f"{name} arrived at {inside['name']}"))
    return out


def shift_alert(kind: str, name: str, duty: dict | None, now: datetime) -> tuple[str, str] | None:
    """late_checkin / early_checkout against today's duty schedule (times are local wall-clock)."""
    if not duty or duty.get("duty_type") == "off":
        return None
    if kind == "check_in" and duty.get("start_time"):
        start = now.replace(hour=duty["start_time"].hour, minute=duty["start_time"].minute, second=0, microsecond=0)
        late = int((now - start).total_seconds() // 60)
        if late > LATE_GRACE_MIN:
            return ("late_checkin", f"{name} checked in {late} minutes late")
    if kind == "check_out" and duty.get("end_time"):
        end = now.replace(hour=duty["end_time"].hour, minute=duty["end_time"].minute, second=0, microsecond=0)
        early = int((end - now).total_seconds() // 60)
        if early > EARLY_GRACE_MIN:
            return ("early_checkout", f"{name} checked out {early} minutes early")
    return None


async def insert_alerts(db: AsyncSession, employee_id: int, alerts: list[tuple[str, str]]):
    for alert_type, message in alerts:
        await db.execute(text("INSERT INTO alerts (employee_id, alert_type, message) VALUES (:e, :t, :m)"),
                         {"e": employee_id, "t": alert_type, "m": message})


async def check_shift_alert(db: AsyncSession, employee_id: int, kind: str):
    now = local_now()
    row = await db.execute(text("""
        SELECT u.full_name, d.duty_type, d.start_time, d.end_time
        FROM users u LEFT JOIN duty_schedules d ON d.employee_id = u.id AND d.schedule_date = :dt
        WHERE u.id = :eid
    """), {"eid": employee_id, "dt": now.date()})
    r = row.mappings().first()
    if not r:
        return
    alert = shift_alert(kind, r["full_name"], dict(r) if r["duty_type"] else None, now)
    if alert:
        await insert_alerts(db, employee_id, [alert])


# ── Scheduler: inactivity + forgotten check-out ───────────────────────────
async def _scan_tenant(conn: asyncpg.Connection):
    today = local_now().date()
    await conn.execute("""
        INSERT INTO alerts (employee_id, alert_type, message)
        SELECT s.employee_id, 'inactivity', u.full_name || ' has not moved or reported for over ' || $1 || ' minutes'
        FROM shifts s JOIN users u ON u.id = s.employee_id
        LEFT JOIN LATERAL (SELECT max(recorded_at) AS last FROM location_pings WHERE employee_id = s.employee_id) p ON TRUE
        WHERE s.is_active AND coalesce(p.last, s.checked_in_at) < NOW() - make_interval(mins => $1)
          AND NOT EXISTS (SELECT 1 FROM alerts a WHERE a.employee_id = s.employee_id AND a.alert_type = 'inactivity'
                          AND a.created_at > NOW() - interval '2 hours')
    """, INACTIVITY_MIN)
    await conn.execute("""
        WITH stale AS (
            UPDATE shifts SET is_active = FALSE WHERE is_active AND shift_date < $1 RETURNING employee_id, shift_date
        )
        INSERT INTO alerts (employee_id, alert_type, message)
        SELECT st.employee_id, 'no_checkout', u.full_name || ' did not check out on ' || st.shift_date
        FROM stale st JOIN users u ON u.id = st.employee_id
    """, today)


async def scheduler_loop(logger):
    from .tenant_provisioner import _parse_master_url
    user, password, host = _parse_master_url()
    while True:
        await asyncio.sleep(SCHEDULER_SECONDS)
        try:
            master = await asyncpg.connect(host=host, user=user, password=password, database="tracker_master")
            try:
                # Only one API worker runs a cycle.
                if not await master.fetchval("SELECT pg_try_advisory_lock(727002)"):
                    continue
                tenants = await master.fetch("SELECT slug, db_name, db_user, db_pass FROM tenants WHERE is_active")
                for t in tenants:
                    try:
                        conn = await asyncpg.connect(host=host, user=t["db_user"], password=t["db_pass"], database=t["db_name"])
                        try:
                            await _scan_tenant(conn)
                        finally:
                            await conn.close()
                    except Exception as exc:
                        logger.error(f"Alert scan failed for {t['slug']}: {exc}")
            finally:
                await master.close()  # closing the session releases the advisory lock
        except Exception as exc:
            logger.error(f"Alert scheduler cycle failed: {exc}")
