# NEXUS RAJAN TRACKER PRO — Reports endpoint
# Daily summary, Check-in/out, Visits, Current location, Material delivery
# Supervisors only ever see their own team (core.auth.team_filter).
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from typing import Optional
from datetime import date
from ....core.tenant import get_tenant_session
from ....core.auth import require_roles, team_filter, STAFF

router = APIRouter(prefix="/reports", tags=["reports"])


@router.get("/daily")
async def daily_report(for_date: Optional[date] = None,
                       db: AsyncSession = Depends(get_tenant_session),
                       user=Depends(require_roles(*STAFF))):
    """One row per field employee for a day: shift times, hours, KM, visits, alerts."""
    rows = await db.execute(text(f"""
        SELECT u.id, u.full_name, u.branch, u.department, u.territory,
               s.checked_in_at, s.checked_out_at, s.is_active AS shift_active, s.total_km,
               CASE WHEN s.is_active THEN EXTRACT(EPOCH FROM (NOW() - s.checked_in_at))/60
                    ELSE s.total_minutes END AS minutes,
               (SELECT COUNT(*) FROM client_visits cv WHERE cv.employee_id = u.id AND DATE(cv.checked_in_at) = :dt) AS visits,
               (SELECT COUNT(*) FROM alerts a WHERE a.employee_id = u.id AND DATE(a.created_at) = :dt
                  AND a.alert_type IN ('gps_off','late_checkin','no_checkout','early_checkout')) AS alerts,
               d.duty_type
        FROM users u
        LEFT JOIN LATERAL (SELECT * FROM shifts WHERE employee_id = u.id AND shift_date = :dt
                           ORDER BY id DESC LIMIT 1) s ON TRUE
        LEFT JOIN duty_schedules d ON d.employee_id = u.id AND d.schedule_date = :dt
        WHERE u.role = 'field_employee' AND u.is_active = TRUE {team_filter(user)}
        ORDER BY u.full_name
    """), {"dt": for_date or date.today()})
    return [dict(r) for r in rows.mappings()]


@router.get("/checkin")
async def checkin_report(
    date_from: date, date_to: date,
    employee_id: Optional[int]=None, branch: Optional[str]=None, department: Optional[str]=None,
    db: AsyncSession = Depends(get_tenant_session),
    user = Depends(require_roles(*STAFF))
):
    where = "WHERE s.shift_date BETWEEN :df AND :dt" + team_filter(user)
    params = {"df": date_from, "dt": date_to}
    if employee_id: where += " AND s.employee_id=:eid"; params["eid"] = employee_id
    if branch: where += " AND u.branch=:branch"; params["branch"] = branch
    if department: where += " AND u.department=:dept"; params["dept"] = department
    rows = await db.execute(text(f"""
        SELECT s.id, s.employee_id, u.full_name, u.department, u.branch, u.territory, u.role,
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
    user = Depends(require_roles(*STAFF))
):
    where = "WHERE DATE(cv.checked_in_at) BETWEEN :df AND :dt" + team_filter(user)
    params = {"df": date_from, "dt": date_to}
    if employee_id: where += " AND cv.employee_id=:eid"; params["eid"] = employee_id
    if client_id: where += " AND cv.client_id=:cid"; params["cid"] = client_id
    rows = await db.execute(text(f"""
        SELECT cv.id, cv.employee_id, cv.client_id, cv.is_active,
               u.full_name as employee, c.name as client,
               cv.checked_in_at, cv.checked_out_at, cv.rating, cv.notes,
               EXTRACT(EPOCH FROM (cv.checked_out_at - cv.checked_in_at))/60 as duration_minutes,
               (SELECT COUNT(*) FROM visit_comments vc WHERE vc.visit_id=cv.id) as comment_count,
               (SELECT COUNT(*) FROM visit_photos vp WHERE vp.visit_id=cv.id) as photo_count,
               (SELECT COUNT(*) FROM material_deliveries md WHERE md.visit_id=cv.id) as material_count
        FROM client_visits cv
        JOIN users u ON u.id=cv.employee_id
        JOIN clients c ON c.id=cv.client_id
        {where} ORDER BY cv.checked_in_at DESC
    """), params)
    return [dict(r) for r in rows.mappings()]


@router.get("/current-location")
async def current_location_report(
    db: AsyncSession = Depends(get_tenant_session),
    user = Depends(require_roles(*STAFF))
):
    """Live snapshot of every field employee's last known position and device telemetry."""
    rows = await db.execute(text(f"""
        SELECT u.id, u.full_name, u.department, u.branch, u.territory, u.role, u.avatar_url,
               sup.full_name AS supervisor_name,
               lp.latitude, lp.longitude, lp.battery_level, lp.gps_enabled, lp.network_type,
               lp.phone_model, lp.recorded_at,
               s.is_active as shift_active, s.checked_in_at,
               d.start_time as duty_start, d.end_time as duty_end, d.duty_type
        FROM users u
        LEFT JOIN users sup ON sup.id = u.supervisor_id
        LEFT JOIN LATERAL (SELECT * FROM location_pings WHERE employee_id = u.id
                           ORDER BY recorded_at DESC LIMIT 1) lp ON TRUE
        LEFT JOIN LATERAL (SELECT * FROM shifts WHERE employee_id = u.id AND shift_date = :today
                           ORDER BY id DESC LIMIT 1) s ON TRUE
        LEFT JOIN duty_schedules d ON d.employee_id = u.id AND d.schedule_date = :today
        WHERE u.role = 'field_employee' AND u.is_active = TRUE {team_filter(user)}
        ORDER BY u.full_name
    """), {"today": date.today()})
    return [dict(r) for r in rows.mappings()]


@router.get("/materials")
async def materials_report(
    date_from: date, date_to: date,
    employee_id: Optional[int]=None, client_id: Optional[int]=None,
    db: AsyncSession = Depends(get_tenant_session),
    user = Depends(require_roles(*STAFF))
):
    where = "WHERE DATE(md.created_at) BETWEEN :df AND :dt" + team_filter(user)
    params = {"df": date_from, "dt": date_to}
    if employee_id: where += " AND md.employee_id=:eid"; params["eid"] = employee_id
    if client_id: where += " AND cv.client_id=:cid"; params["cid"] = client_id
    rows = await db.execute(text(f"""
        SELECT md.id, md.employee_id, cv.client_id, u.full_name as employee, c.name as client,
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
                         user = Depends(require_roles(*STAFF))):
    rows = await db.execute(text(f"""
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
        LEFT JOIN LATERAL (SELECT * FROM shifts WHERE employee_id = u.id AND shift_date = :today
                           ORDER BY id DESC LIMIT 1) s ON TRUE
        LEFT JOIN duty_schedules d ON d.employee_id=u.id AND d.schedule_date=:today
        LEFT JOIN LATERAL (
            SELECT COUNT(*) as visits_today FROM client_visits
            WHERE employee_id=u.id AND DATE(checked_in_at)=:today
        ) cv_count ON TRUE
        WHERE u.role='field_employee' AND u.is_active=TRUE {team_filter(user)}
        ORDER BY u.full_name
    """), {"today": date.today()})
    return [dict(r) for r in rows.mappings()]
