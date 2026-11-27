# NEXUS RAJAN TRACKER PRO — GPS and duty window logic
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from datetime import date, datetime, timezone
import math

def haversine_km(lat1, lon1, lat2, lon2) -> float:
    R = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat/2)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon/2)**2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))

async def get_employee_duty(employee_id: int, for_date: date, db: AsyncSession) -> dict | None:
    row = await db.execute(
        text("""
            SELECT duty_type, start_time, end_time, break_minutes, grace_after_min
            FROM duty_schedules
            WHERE employee_id = :eid AND schedule_date = :dt
        """),
        {"eid": employee_id, "dt": for_date}
    )
    return dict(row.mappings().first()) if row.rowcount != 0 else None

async def is_in_duty_window(employee_id: int, db: AsyncSession) -> bool:
    now = datetime.now(timezone.utc)
    duty = await get_employee_duty(employee_id, now.date(), db)
    if not duty or duty["duty_type"] == "off":
        return False
    if not duty["start_time"] or not duty["end_time"]:
        return False
    grace = duty.get("grace_after_min", 30)
    start = datetime.combine(now.date(), duty["start_time"]).replace(tzinfo=timezone.utc)
    end = datetime.combine(now.date(), duty["end_time"]).replace(tzinfo=timezone.utc)
    from datetime import timedelta
    end_with_grace = end + timedelta(minutes=grace)
    return start <= now <= end_with_grace

async def record_ping(employee_id: int, lat: float, lng: float, payload: dict, db: AsyncSession) -> bool:
    """Store a ping and raise ping-time alerts. Returns False when GPS tracking is turned off for the user."""
    from .alert_engine import ping_alerts, insert_alerts
    u = (await db.execute(text("SELECT full_name, feat_gps, feat_geofence FROM users WHERE id=:id"),
                          {"id": employee_id})).mappings().first()
    if not u or u["feat_gps"] is False:
        return False
    prev = (await db.execute(text("""
        SELECT gps_enabled, battery_level, inside_client_id FROM location_pings
        WHERE employee_id=:eid ORDER BY recorded_at DESC LIMIT 1
    """), {"eid": employee_id})).mappings().first()
    inside = (await db.execute(text("""
        SELECT id, name FROM clients
        WHERE is_active AND latitude IS NOT NULL AND longitude IS NOT NULL
          AND 12742000 * asin(sqrt(power(sin(radians(latitude::float8 - CAST(:lat AS float8)) / 2), 2)
              + cos(radians(CAST(:lat AS float8))) * cos(radians(latitude::float8))
              * power(sin(radians(longitude::float8 - CAST(:lng AS float8)) / 2), 2))) <= geofence_radius
        LIMIT 1
    """), {"lat": lat, "lng": lng})).mappings().first()
    gps = payload.get("gps_enabled", True)
    await db.execute(text("""
        INSERT INTO location_pings
            (employee_id, latitude, longitude, accuracy, altitude, speed,
             battery_level, gps_enabled, network_type, phone_model, inside_client_id, recorded_at)
        VALUES
            (:eid, :lat, :lng, :acc, :alt, :spd,
             :bat, :gps, :net, :phone, :inside, COALESCE(CAST(:rec AS timestamptz), NOW()))
    """), {
        "eid": employee_id, "lat": lat, "lng": lng,
        "acc": payload.get("accuracy"), "alt": payload.get("altitude"),
        "spd": payload.get("speed"), "bat": payload.get("battery_level"),
        "gps": gps, "net": payload.get("network_type"),
        "phone": payload.get("phone_model"), "inside": inside["id"] if inside else None,
        "rec": payload.get("recorded_at")
    })
    await insert_alerts(db, employee_id, ping_alerts(
        u["full_name"], dict(prev) if prev else None, gps, payload.get("battery_level"),
        dict(inside) if inside else None, u["feat_geofence"] is not False))
    await db.commit()
    return True

async def get_employee_route(employee_id: int, for_date: date, db: AsyncSession) -> dict:
    pings = await db.execute(text("""
        SELECT latitude, longitude, battery_level, gps_enabled, network_type, speed, recorded_at
        FROM location_pings
        WHERE employee_id = :eid AND DATE(recorded_at) = :dt
        ORDER BY recorded_at
    """), {"eid": employee_id, "dt": for_date})
    ping_rows = [dict(r) for r in pings.mappings()]

    shift = await db.execute(text("""
        SELECT checked_in_at, checked_out_at, total_km, total_minutes, is_active
        FROM shifts WHERE employee_id = :eid AND shift_date = :dt
        ORDER BY id DESC LIMIT 1
    """), {"eid": employee_id, "dt": for_date})
    shift_row = shift.mappings().first()

    visits = await db.execute(text("""
        SELECT cv.id, c.name as client, cv.checked_in_at, cv.checked_out_at,
               cv.checkin_lat as latitude, cv.checkin_lng as longitude, cv.rating
        FROM client_visits cv JOIN clients c ON c.id = cv.client_id
        WHERE cv.employee_id = :eid AND DATE(cv.checked_in_at) = :dt
        ORDER BY cv.checked_in_at
    """), {"eid": employee_id, "dt": for_date})
    visit_rows = [dict(r) for r in visits.mappings()]

    # Calculate total KM from pings
    total_km = 0.0
    for i in range(1, len(ping_rows)):
        total_km += haversine_km(
            float(ping_rows[i-1]["latitude"]), float(ping_rows[i-1]["longitude"]),
            float(ping_rows[i]["latitude"]), float(ping_rows[i]["longitude"])
        )

    return {
        "pings": ping_rows,
        "shift": dict(shift_row) if shift_row else None,
        "visits": visit_rows,
        "total_km": round(total_km, 2)
    }
