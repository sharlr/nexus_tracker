# NEXUS RAJAN TRACKER PRO — Authentication endpoints
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
from fastapi import APIRouter, Depends, HTTPException, status, Header
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from typing import Optional
from ....core.database import get_master_db
from ....core.security import verify_password, create_token, hash_password
from ....core.tenant import resolve_tenant, get_tenant_session, invalidate_tenant_cache
from ....core.auth import get_current_user

router = APIRouter(prefix="/auth", tags=["auth"])

@router.post("/superadmin/login")
async def superadmin_login(form: OAuth2PasswordRequestForm = Depends(),
                            db: AsyncSession = Depends(get_master_db)):
    row = await db.execute(
        text("SELECT id, hashed_pass, full_name FROM super_admins WHERE email = :e AND is_active = TRUE"),
        {"e": form.username}
    )
    user = row.mappings().first()
    if not user or not verify_password(form.password, user["hashed_pass"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_token({"sub": str(user["id"]), "role": "superadmin", "tenant": "master"})
    return {"access_token": token, "token_type": "bearer", "role": "superadmin",
            "full_name": user["full_name"]}

@router.post("/login")
async def tenant_login(
    form: OAuth2PasswordRequestForm = Depends(),
    tenant: dict = Depends(resolve_tenant),
    db: AsyncSession = Depends(get_tenant_session)
):
    row = await db.execute(
        text("""SELECT id, hashed_pass, full_name, role, language, feat_gps, feat_visits, feat_tasks
                FROM users WHERE email = :e AND is_active = TRUE AND role <> 'customer'"""),
        {"e": form.username}
    )
    user = row.mappings().first()
    if not user or not verify_password(form.password, user["hashed_pass"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_token({
        "sub": str(user["id"]), "role": user["role"],
        "tenant": tenant["slug"], "tenant_id": tenant["id"]
    })
    return {
        "access_token": token, "token_type": "bearer", "user_id": user["id"],
        "role": user["role"], "full_name": user["full_name"],
        "language": user["language"],
        "tenant_name": tenant["name"], "tenant_logo": tenant["logo_url"],
        "features": {"gps": user["feat_gps"] is not False, "visits": user["feat_visits"] is not False,
                     "tasks": user["feat_tasks"] is not False}
    }

@router.get("/tenant-info")
async def get_tenant_info(tenant: dict = Depends(resolve_tenant)):
    """Called by mobile apps on first launch to get branding."""
    return {
        "name": tenant["name"],
        "slug": tenant["slug"],
        "logo_url": tenant["logo_url"],
        "max_employees": tenant["max_employees"]
    }


@router.get("/me")
async def me(tenant: dict = Depends(resolve_tenant), db: AsyncSession = Depends(get_tenant_session),
             user: dict = Depends(get_current_user)):
    """Profile + today's duty for the mobile apps (any staff role)."""
    if user.get("role") == "customer":
        raise HTTPException(status_code=403, detail="Customers can only use the portal")
    from ....services.alert_engine import local_now
    row = await db.execute(text("""
        SELECT u.id, u.email, u.full_name, u.role, u.phone, u.department, u.branch, u.territory,
               u.designation, u.gender, u.language, u.created_at,
               u.feat_gps, u.feat_visits, u.feat_tasks,
               sup.full_name AS supervisor_name, sup.role AS supervisor_role, mgr.full_name AS manager_name,
               d.duty_type, d.start_time, d.end_time, d.break_minutes, d.grace_after_min
        FROM users u
        LEFT JOIN users sup ON sup.id = u.supervisor_id
        LEFT JOIN users mgr ON mgr.id = sup.supervisor_id
        LEFT JOIN duty_schedules d ON d.employee_id = u.id AND d.schedule_date = :today
        WHERE u.id = :id AND u.is_active
    """), {"id": int(user["sub"]), "today": local_now().date()})
    r = row.mappings().first()
    if not r:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return {**dict(r), "tenant_name": tenant["name"], "tenant_logo": tenant["logo_url"]}
