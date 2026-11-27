# NEXUS RAJAN TRACKER PRO — GPS ping + check-in/out endpoints
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime, timedelta, timezone
from ....core.tenant import get_tenant_session
from ....core.security import decode_token
from ....services.gps_service import record_ping, get_employee_route
from ....services.alert_engine import check_shift_alert
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError

router = APIRouter(prefix="/checkin", tags=["checkin"])
oauth2 = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")

async def get_current_user(token: str = Depends(oauth2)):
    try: return decode_token(token)
    except JWTError: raise HTTPException(401)

class PingPayload(BaseModel):
    latitude: float
    longitude: float
    accuracy: Optional[float] = None
    altitude: Optional[float] = None
    speed: Optional[float] = None
    battery_level: Optional[int] = None
    gps_enabled: Optional[bool] = True
    network_type: Optional[str] = None
    phone_model: Optional[str] = None
    recorded_at: Optional[datetime] = None  # set by the phone for pings queued while offline

@router.post("/ping")
async def gps_ping(payload: PingPayload, db: AsyncSession = Depends(get_tenant_session),
                   user = Depends(get_current_user)):
    """Background GPS service calls this every 10m of movement, throughout duty window."""
    data = payload.dict()
    rec = data.get("recorded_at")
    now = datetime.now(timezone.utc)
    if rec is not None:
        rec = rec if rec.tzinfo else rec.replace(tzinfo=timezone.utc)
        # Trust the phone clock only within the offline-queue retention window
        data["recorded_at"] = rec if now - timedelta(days=3) <= rec <= now + timedelta(minutes=5) else None
    recorded = await record_ping(int(user["sub"]), payload.latitude, payload.longitude, data, db)
    return {"recorded": recorded}

@router.post("/check-in")
async def check_in(payload: PingPayload, db: AsyncSession = Depends(get_tenant_session),
                   user = Depends(get_current_user)):
    emp_id = int(user["sub"])
    # Close any open shift first
    await db.execute(text("""
        UPDATE shifts SET is_active=FALSE, checked_out_at=NOW()
        WHERE employee_id=:eid AND is_active=TRUE
    """), {"eid": emp_id})
    row = await db.execute(text("""
        INSERT INTO shifts (employee_id, checked_in_at, checkin_lat, checkin_lng, is_active, shift_date)
        VALUES (:eid, NOW(), :lat, :lng, TRUE, :sd) RETURNING id
    """), {"eid": emp_id, "lat": payload.latitude, "lng": payload.longitude, "sd": date.today()})
    shift_id = row.scalar()
    await check_shift_alert(db, emp_id, "check_in")
    await record_ping(emp_id, payload.latitude, payload.longitude, payload.dict(), db)
    await db.commit()  # record_ping skips its commit when GPS tracking is off for this user
    return {"shift_id": shift_id, "message": "Checked in"}

@router.post("/check-out")
async def check_out(payload: PingPayload, db: AsyncSession = Depends(get_tenant_session),
                    user = Depends(get_current_user)):
    emp_id = int(user["sub"])
    # Calculate total KM from today's pings
    from ....services.gps_service import get_employee_route
    route = await get_employee_route(emp_id, date.today(), db)
    total_km = route["total_km"]
    shift = await db.execute(text("""
        SELECT id, checked_in_at FROM shifts WHERE employee_id=:eid AND is_active=TRUE ORDER BY id DESC LIMIT 1
    """), {"eid": emp_id})
    s = shift.mappings().first()
    if not s: raise HTTPException(400, "No active shift")
    from datetime import datetime, timezone
    mins = int((datetime.now(timezone.utc) - s["checked_in_at"].replace(tzinfo=timezone.utc)).total_seconds() / 60)
    await db.execute(text("""
        UPDATE shifts SET is_active=FALSE, checked_out_at=NOW(),
            checkout_lat=:lat, checkout_lng=:lng, total_km=:km, total_minutes=:mins
        WHERE id=:sid
    """), {"lat": payload.latitude, "lng": payload.longitude, "km": total_km, "mins": mins, "sid": s["id"]})
    await check_shift_alert(db, emp_id, "check_out")
    await record_ping(emp_id, payload.latitude, payload.longitude, payload.dict(), db)
    await db.commit()
    return {"message": "Checked out", "total_km": total_km, "total_minutes": mins}

@router.get("/today")
async def get_today(db: AsyncSession = Depends(get_tenant_session), user = Depends(get_current_user)):
    emp_id = int(user["sub"])
    shift = await db.execute(text("""
        SELECT id, checked_in_at, checked_out_at, is_active, total_km, total_minutes, shift_date
        FROM shifts WHERE employee_id=:eid AND shift_date=:dt ORDER BY id DESC LIMIT 1
    """), {"eid": emp_id, "dt": date.today()})
    s = shift.mappings().first()
    return dict(s) if s else None

@router.get("/route/{employee_id}")
async def get_route(employee_id: int, for_date: Optional[date] = None,
                    db: AsyncSession = Depends(get_tenant_session),
                    user = Depends(get_current_user)):
    if user.get("role") == "field_employee" and int(user["sub"]) != employee_id:
        raise HTTPException(403, "You can only view your own route")
    return await get_employee_route(employee_id, for_date or date.today(), db)
