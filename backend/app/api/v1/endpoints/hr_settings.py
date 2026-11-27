# NEXUS RAJAN TRACKER PRO — HR notification settings
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
from fastapi import APIRouter, Depends, HTTPException
from ....core.auth import require_roles, STAFF
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from pydantic import BaseModel
from typing import List
from ....core.tenant import get_tenant_session
from ....core.security import decode_token
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError

router = APIRouter(prefix="/hr", tags=["hr"])
oauth2 = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")
async def get_current_user(token: str = Depends(oauth2)):
    try: return decode_token(token)
    except JWTError: raise HTTPException(401)

class HRNotifSettings(BaseModel):
    notif_checkin: bool = True
    notif_checkout: bool = True
    notif_left_office: bool = True
    notif_arrival_client: bool = True
    notif_departure_client: bool = False
    notif_task_complete: bool = True
    notif_material_delivery: bool = True

@router.get("/notif-settings")
async def get_settings(db: AsyncSession = Depends(get_tenant_session), user = Depends(get_current_user)):
    uid = int(user["sub"])
    row = await db.execute(text("SELECT * FROM hr_notif_settings WHERE hr_user_id=:uid"), {"uid":uid})
    r = row.mappings().first()
    return dict(r) if r else HRNotifSettings().dict()

@router.post("/notif-settings")
async def save_settings(req: HRNotifSettings, db: AsyncSession = Depends(get_tenant_session),
                        user = Depends(get_current_user)):
    uid = int(user["sub"])
    await db.execute(text("""
        INSERT INTO hr_notif_settings (hr_user_id, notif_checkin, notif_checkout, notif_left_office,
            notif_arrival_client, notif_departure_client, notif_task_complete, notif_material_delivery)
        VALUES (:uid,:ci,:co,:lo,:ac,:dc,:tc,:md)
        ON CONFLICT (hr_user_id) DO UPDATE SET
            notif_checkin=EXCLUDED.notif_checkin, notif_checkout=EXCLUDED.notif_checkout,
            notif_left_office=EXCLUDED.notif_left_office, notif_arrival_client=EXCLUDED.notif_arrival_client,
            notif_departure_client=EXCLUDED.notif_departure_client,
            notif_task_complete=EXCLUDED.notif_task_complete,
            notif_material_delivery=EXCLUDED.notif_material_delivery,
            updated_at=NOW()
    """), {"uid":uid,"ci":req.notif_checkin,"co":req.notif_checkout,"lo":req.notif_left_office,
           "ac":req.notif_arrival_client,"dc":req.notif_departure_client,
           "tc":req.notif_task_complete,"md":req.notif_material_delivery})
    await db.commit()
    return {"message":"Settings saved"}

@router.get("/monitored-employees")
async def get_monitored(db: AsyncSession = Depends(get_tenant_session), user = Depends(require_roles(*STAFF))):
    uid = int(user["sub"])
    rows = await db.execute(text("""
        SELECT u.id, u.full_name, u.department, u.branch
        FROM hr_monitored_employees hme JOIN users u ON u.id=hme.employee_id
        WHERE hme.hr_user_id=:uid ORDER BY u.full_name
    """), {"uid":uid})
    return [dict(r) for r in rows.mappings()]

@router.post("/monitored-employees")
async def set_monitored(employee_ids: List[int], db: AsyncSession = Depends(get_tenant_session),
                        user = Depends(require_roles(*STAFF))):
    uid = int(user["sub"])
    await db.execute(text("DELETE FROM hr_monitored_employees WHERE hr_user_id=:uid"), {"uid":uid})
    for eid in employee_ids:
        await db.execute(text("""
            INSERT INTO hr_monitored_employees (hr_user_id, employee_id)
            VALUES (:uid,:eid) ON CONFLICT DO NOTHING
        """), {"uid":uid,"eid":eid})
    await db.commit()
    return {"message":f"{len(employee_ids)} employees monitored"}

@router.get("/journey/{employee_id}")
async def employee_journey(employee_id: int, date_from: str, date_to: str,
                           db: AsyncSession = Depends(get_tenant_session),
                           user = Depends(require_roles(*STAFF))):
    from datetime import date as d
    df = d.fromisoformat(date_from)
    dt = d.fromisoformat(date_to)
    pings = await db.execute(text("""
        SELECT latitude, longitude, battery_level, recorded_at
        FROM location_pings WHERE employee_id=:eid AND DATE(recorded_at) BETWEEN :df AND :dt
        ORDER BY recorded_at
    """), {"eid":employee_id,"df":df,"dt":dt})
    visits = await db.execute(text("""
        SELECT c.name as place, cv.checked_in_at, cv.checked_out_at, cv.rating,
               cv.checkin_lat as latitude, cv.checkin_lng as longitude
        FROM client_visits cv JOIN clients c ON c.id=cv.client_id
        WHERE cv.employee_id=:eid AND DATE(cv.checked_in_at) BETWEEN :df AND :dt
        ORDER BY cv.checked_in_at
    """), {"eid":employee_id,"df":df,"dt":dt})
    ping_list = [dict(r) for r in pings.mappings()]
    # Calculate total KM
    from ....services.gps_service import haversine_km
    total_km = sum(haversine_km(
        float(ping_list[i-1]["latitude"]), float(ping_list[i-1]["longitude"]),
        float(ping_list[i]["latitude"]), float(ping_list[i]["longitude"])
    ) for i in range(1, len(ping_list)))
    return {
        "pings": ping_list,
        "visits": [dict(r) for r in visits.mappings()],
        "total_km": round(total_km, 2)
    }
