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
        text("SELECT id, hashed_pass, full_name, role, language FROM users WHERE email = :e AND is_active = TRUE"),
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
        "access_token": token, "token_type": "bearer",
        "role": user["role"], "full_name": user["full_name"],
        "language": user["language"],
        "tenant_name": tenant["name"], "tenant_logo": tenant["logo_url"]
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
