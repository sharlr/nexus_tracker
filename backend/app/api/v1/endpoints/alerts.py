# NEXUS RAJAN TRACKER PRO — Alerts endpoint
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from typing import Optional
from ....core.tenant import get_tenant_session
from ....core.security import decode_token
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError

router = APIRouter(prefix="/alerts", tags=["alerts"])
oauth2 = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")
async def get_current_user(token: str = Depends(oauth2)):
    try: return decode_token(token)
    except JWTError: raise HTTPException(401)

@router.get("")
async def get_alerts(unread_only: bool=False, alert_type: Optional[str]=None,
                     db: AsyncSession = Depends(get_tenant_session),
                     user = Depends(get_current_user)):
    where = "WHERE 1=1"
    params = {}
    if unread_only: where += " AND a.is_read=FALSE"
    if alert_type: where += " AND a.alert_type=:atype"; params["atype"] = alert_type
    rows = await db.execute(text(f"""
        SELECT a.id, a.alert_type, a.message, a.is_read, a.created_at,
               u.full_name as employee_name
        FROM alerts a JOIN users u ON u.id=a.employee_id
        {where} ORDER BY a.created_at DESC LIMIT 100
    """), params)
    return [dict(r) for r in rows.mappings()]

@router.post("/{alert_id}/read")
async def mark_read(alert_id: int, db: AsyncSession = Depends(get_tenant_session),
                    user = Depends(get_current_user)):
    await db.execute(text("UPDATE alerts SET is_read=TRUE WHERE id=:id"),{"id":alert_id})
    await db.commit()
    return {"message":"Marked read"}

@router.post("/mark-all-read")
async def mark_all_read(db: AsyncSession = Depends(get_tenant_session),
                        user = Depends(get_current_user)):
    await db.execute(text("UPDATE alerts SET is_read=TRUE WHERE is_read=FALSE"))
    await db.commit()
    return {"message":"All read"}
