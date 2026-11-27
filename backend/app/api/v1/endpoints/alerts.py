# NEXUS RAJAN TRACKER PRO — Alerts endpoint
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from typing import Optional
from ....core.tenant import get_tenant_session
from ....core.auth import get_current_user, require_roles, team_filter, STAFF

router = APIRouter(prefix="/alerts", tags=["alerts"])


def _scope(user: dict) -> str:
    if user.get("role") == "field_employee":
        return f" AND a.employee_id = {int(user['sub'])}"
    return team_filter(user)


@router.get("")
async def get_alerts(unread_only: bool=False, alert_type: Optional[str]=None, limit: int = 200,
                     db: AsyncSession = Depends(get_tenant_session),
                     user = Depends(get_current_user)):
    where = "WHERE 1=1" + _scope(user)
    params = {"limit": min(max(limit, 1), 1000)}
    if unread_only: where += " AND a.is_read=FALSE"
    if alert_type: where += " AND a.alert_type=CAST(:atype AS alert_type)"; params["atype"] = alert_type
    rows = await db.execute(text(f"""
        SELECT a.id, a.alert_type, a.message, a.is_read, a.created_at, a.employee_id,
               u.full_name as employee_name, u.branch, u.department, u.territory,
               (SELECT battery_level FROM location_pings lp WHERE lp.employee_id = a.employee_id
                  AND lp.recorded_at <= a.created_at ORDER BY lp.recorded_at DESC LIMIT 1) AS battery_level
        FROM alerts a JOIN users u ON u.id=a.employee_id
        {where} ORDER BY a.created_at DESC LIMIT :limit
    """), params)
    return [dict(r) for r in rows.mappings()]


@router.get("/unread-count")
async def unread_count(db: AsyncSession = Depends(get_tenant_session), user = Depends(get_current_user)):
    row = await db.execute(text(f"""
        SELECT COUNT(*) FROM alerts a JOIN users u ON u.id=a.employee_id WHERE a.is_read=FALSE {_scope(user)}
    """))
    return {"count": row.scalar()}


@router.post("/{alert_id}/read")
async def mark_read(alert_id: int, db: AsyncSession = Depends(get_tenant_session),
                    user = Depends(require_roles(*STAFF))):
    await db.execute(text("UPDATE alerts SET is_read=TRUE WHERE id=:id"), {"id": alert_id})
    await db.commit()
    return {"message": "Marked read"}


@router.post("/mark-all-read")
async def mark_all_read(db: AsyncSession = Depends(get_tenant_session),
                        user = Depends(require_roles(*STAFF))):
    await db.execute(text(f"""
        UPDATE alerts a SET is_read=TRUE FROM users u
        WHERE u.id = a.employee_id AND a.is_read=FALSE {team_filter(user)}
    """))
    await db.commit()
    return {"message": "All read"}
