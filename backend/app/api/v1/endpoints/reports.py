# NEXUS RAJAN TRACKER PRO — Reports endpoint
# Check-in/out, Visits, Current location, Material delivery
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from typing import Optional
from datetime import date
from ....core.tenant import get_tenant_session
from ....core.security import decode_token
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError

router = APIRouter(prefix="/reports", tags=["reports"])
oauth2 = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")
async def get_current_user(token: str = Depends(oauth2)):
    try: return decode_token(token)
    except JWTError: raise HTTPException(401)
def require_roles(*roles):
    async def c(u=Depends(get_current_user)):
        if u.get("role") not in roles: raise HTTPException(403)
        return u
    return c

@router.get("/checkin")
async def checkin_report(
    date_from: date, date_to: date,
    employee_id: Optional[int]=None, branch: Optional[str]=None, department: Optional[str]=None,
    db: AsyncSession = Depends(get_tenant_session),
    user = Depends(require_roles("admin","manager","hr","supervisor"))
):
    where = "WHERE s.shift_date BETWEEN :df AND :dt"
    params = {"df": date_from, "dt": date_to}
    if employee_id: where += " AND s.employee_id=:eid"; params["eid"] = employee_id
    if branch: where += " AND u.branch=:branch"; params["branch"] = branch
    if department: where += " AND u.department=:dept"; params["dept"] = department
    rows = await db.execute(text(f"""
        SELECT u.full_name, u.department, u.branch, u.role,
               s.shift_date, s.checked_in_at, s.checked_out_at,
               s.total_km, s.total_minutes, s.is_active,
               d.start_time as duty_start, d.end_time as duty_end
        FROM shifts s
        JOIN users u ON u.id=s.employee_id
        LEFT JOIN duty_schedules d ON d.employee_id=s.employee_id AND d.schedule_date=s.shift_date
        {where} ORDER BY s.shift_date DESC, u.full_name
    """), params)
    return [dict(r) for r in rows.mappings()]

@router.get("/visits")
async def visits_report(
    date_from: date, date_to: date,
    employee_id: Optional[int]=None, client_id: Optional[int]=None,
    db: AsyncSession = Depends(get_tenant_session),
    user = Depends(require_roles("admin","manager","hr","supervisor"))
):
    where = "WHERE DATE(cv.checked_in_at) BETWEEN :df AND :dt"
    params = {"df": date_from, "dt": date_to}
    if employee_id: where += " AND cv.employee_id=:eid"; params["eid"] = employee_id
    if client_id: where += " AND cv.client_id=:cid"; params["cid"] = client_id
    rows = await db.execute(text(f"""
        SELECT u.full_name as employee, c.name as client,
               cv.checked_in_at, cv.checked_out_at, cv.rating, cv.notes,
               EXTRACT(EPOCH FROM (cv.checked_out_at - cv.checked_in_at))/60 as duration_minutes,
               (SELECT COUNT(*) FROM visit_comments vc WHERE vc.visit_id=cv.id) as comment_count,
               (SELECT COUNT(*) FROM visit_photos vp WHERE vp.visit_id=cv.id) as photo_count
        FROM client_visits cv
        JOIN users u ON u.id=cv.employee_id
        JOIN clients c ON c.id=cv.client_id
        {where} ORDER BY cv.checked_in_at DESC
    """), params)
    return [dict(r) for r in rows.mappings()]

@router.get("/current-location")
async def current_location_report(
    db: AsyncSession = Depends(get_tenant_session),
    user = Depends(require_roles("admin","manager","hr","supervisor"))
):
    """Live snapshot of every employee's last known position."""
    from datetime import date as dt
    rows = await db.execute(text("""
        SELECT DISTINCT ON (u.id)
            u.id, u.full_name, u.department, u.branch, u.role,
            lp.latitude, lp.longitude, lp.battery_level, lp.gps_enabled, lp.recorded_at,
            s.is_active as shift_active, s.checked_in_at,
            d.start_time as duty_start, d.end_time as duty_end, d.duty_type
        FROM users u
        LEFT JOIN location_pings lp ON lp.employee_id = u.id
        LEFT JOIN shifts s ON s.employee_id = u.id AND s.shift_date = :today
        LEFT JOIN duty_schedules d ON d.employee_id = u.id AND d.schedule_date = :today
        WHERE u.role = 'field_employee' AND u.is_active = TRUE
        ORDER BY u.id, lp.recorded_at DESC
    """), {"today": dt.today()})
    return [dict(r) for r in rows.mappings()]

@router.get("/materials")
async def materials_report(
    date_from: date, date_to: date,
    employee_id: Optional[int]=None, client_id: Optional[int]=None,
    db: AsyncSession = Depends(get_tenant_session),
    user = Depends(require_roles("admin","manager","hr","supervisor"))
):
    where = "WHERE DATE(md.created_at) BETWEEN :df AND :dt"
    params = {"df": date_from, "dt": date_to}
    if employee_id: where += " AND md.employee_id=:eid"; params["eid"] = employee_id
    if client_id: where += " AND cv.client_id=:cid"; params["cid"] = client_id
    rows = await db.execute(text(f"""
        SELECT u.full_name as employee, c.name as client,
               md.item_name, md.quantity, md.unit, md.created_at,
               cv.checked_in_at as visit_start
        FROM material_deliveries md
        JOIN client_visits cv ON cv.id=md.visit_id
        JOIN users u ON u.id=md.employee_id
        JOIN clients c ON c.id=cv.client_id
        {where} ORDER BY md.created_at DESC
    """), params)
    return [dict(r) for r in rows.mappings()]

@router.get("/hr/team-status")
async def hr_team_status(db: AsyncSession = Depends(get_tenant_session),
                          user = Depends(require_roles("admin","manager","hr","supervisor"))):
    from datetime import date as dt
    rows = await db.execute(text("""
        SELECT u.id, u.full_name, u.department, u.branch,
               lp.latitude, lp.longitude, lp.battery_level, lp.gps_enabled, lp.recorded_at,
               s.is_active as shift_active, s.checked_in_at, s.checked_out_at,
               d.duty_type, d.start_time, d.end_time,
               cv_count.visits_today
        FROM users u
        LEFT JOIN LATERAL (
            SELECT latitude, longitude, battery_level, gps_enabled, recorded_at
            FROM location_pings WHERE employee_id=u.id
            ORDER BY recorded_at DESC LIMIT 1
        ) lp ON TRUE
        LEFT JOIN shifts s ON s.employee_id=u.id AND s.shift_date=:today
        LEFT JOIN duty_schedules d ON d.employee_id=u.id AND d.schedule_date=:today
        LEFT JOIN LATERAL (
            SELECT COUNT(*) as visits_today FROM client_visits
            WHERE employee_id=u.id AND DATE(checked_in_at)=:today
        ) cv_count ON TRUE
        WHERE u.role='field_employee' AND u.is_active=TRUE
        ORDER BY u.full_name
    """), {"today": dt.today()})
    return [dict(r) for r in rows.mappings()]
