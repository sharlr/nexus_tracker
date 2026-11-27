# NEXUS RAJAN TRACKER PRO — Individual duty schedule management
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from pydantic import BaseModel
from typing import Optional, List
from datetime import date, time
from ....core.tenant import get_tenant_session
from ....core.security import decode_token
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError

router = APIRouter(prefix="/duty", tags=["duty"])
oauth2 = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")

async def get_current_user(token: str = Depends(oauth2)):
    try: return decode_token(token)
    except JWTError: raise HTTPException(401)

def require_roles(*roles):
    async def checker(user=Depends(get_current_user)):
        if user.get("role") not in roles: raise HTTPException(403)
        return user
    return checker

class DutyScheduleEntry(BaseModel):
    employee_id: int
    schedule_date: date
    duty_type: str = "standard"  # standard|custom|half|off
    start_time: Optional[time] = None
    end_time: Optional[time] = None
    break_minutes: Optional[int] = 60
    grace_after_min: Optional[int] = 30
    note: Optional[str] = None

class BulkDutyRequest(BaseModel):
    employee_id: int
    entries: List[DutyScheduleEntry]

@router.get("/{employee_id}")
async def get_employee_schedule(
    employee_id: int, year: int, month: int,
    db: AsyncSession = Depends(get_tenant_session),
    user = Depends(require_roles("admin", "manager", "hr", "supervisor"))
):
    rows = await db.execute(text("""
        SELECT id, employee_id, schedule_date, duty_type,
               start_time, end_time, break_minutes, grace_after_min, note
        FROM duty_schedules
        WHERE employee_id=:eid AND EXTRACT(YEAR FROM schedule_date)=:yr
              AND EXTRACT(MONTH FROM schedule_date)=:mo
        ORDER BY schedule_date
    """), {"eid": employee_id, "yr": year, "mo": month})
    return [dict(r) for r in rows.mappings()]

@router.post("/upsert")
async def upsert_schedule(entry: DutyScheduleEntry,
                          db: AsyncSession = Depends(get_tenant_session),
                          user = Depends(require_roles("admin", "manager"))):
    await db.execute(text("""
        INSERT INTO duty_schedules
            (employee_id, schedule_date, duty_type, start_time, end_time,
             break_minutes, grace_after_min, note)
        VALUES (:eid, :dt, :dtype, :st, :et, :brk, :grace, :note)
        ON CONFLICT (employee_id, schedule_date)
        DO UPDATE SET duty_type=EXCLUDED.duty_type, start_time=EXCLUDED.start_time,
            end_time=EXCLUDED.end_time, break_minutes=EXCLUDED.break_minutes,
            grace_after_min=EXCLUDED.grace_after_min, note=EXCLUDED.note
    """), {
        "eid": entry.employee_id, "dt": entry.schedule_date,
        "dtype": entry.duty_type, "st": entry.start_time, "et": entry.end_time,
        "brk": entry.break_minutes, "grace": entry.grace_after_min, "note": entry.note
    })
    await db.commit()
    return {"message": "Schedule saved"}

@router.post("/bulk")
async def bulk_upsert(req: BulkDutyRequest,
                      db: AsyncSession = Depends(get_tenant_session),
                      user = Depends(require_roles("admin", "manager"))):
    for entry in req.entries:
        await db.execute(text("""
            INSERT INTO duty_schedules
                (employee_id, schedule_date, duty_type, start_time, end_time,
                 break_minutes, grace_after_min, note)
            VALUES (:eid, :dt, :dtype, :st, :et, :brk, :grace, :note)
            ON CONFLICT (employee_id, schedule_date)
            DO UPDATE SET duty_type=EXCLUDED.duty_type, start_time=EXCLUDED.start_time,
                end_time=EXCLUDED.end_time, break_minutes=EXCLUDED.break_minutes,
                grace_after_min=EXCLUDED.grace_after_min, note=EXCLUDED.note
        """), {
            "eid": req.employee_id, "dt": entry.schedule_date,
            "dtype": entry.duty_type, "st": entry.start_time, "et": entry.end_time,
            "brk": entry.break_minutes, "grace": entry.grace_after_min, "note": entry.note
        })
    await db.commit()
    return {"message": f"{len(req.entries)} entries saved"}

@router.delete("/{employee_id}/{schedule_date}")
async def delete_schedule_day(employee_id: int, schedule_date: date,
                               db: AsyncSession = Depends(get_tenant_session),
                               user = Depends(require_roles("admin", "manager"))):
    await db.execute(text(
        "DELETE FROM duty_schedules WHERE employee_id=:eid AND schedule_date=:dt"
    ), {"eid": employee_id, "dt": schedule_date})
    await db.commit()
    return {"message": "Deleted"}

@router.get("/mobile/{employee_id}/today")
async def get_today_duty(employee_id: int, db: AsyncSession = Depends(get_tenant_session),
                         user = Depends(get_current_user)):
    if user.get("role") == "field_employee" and int(user["sub"]) != employee_id:
        raise HTTPException(403, "Insufficient permissions")
    from ....services.alert_engine import local_now
    from datetime import date as dt
    row = await db.execute(text("""
        SELECT duty_type, start_time, end_time, break_minutes, grace_after_min
        FROM duty_schedules WHERE employee_id=:eid AND schedule_date=:today
    """), {"eid": employee_id, "today": local_now().date()})
    r = row.mappings().first()
    return dict(r) if r else None
