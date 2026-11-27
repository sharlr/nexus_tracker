# NEXUS RAJAN TRACKER PRO — Super-admin endpoints (NEXUS RAJAN only)
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from typing import List, Optional
from pydantic import BaseModel
from ....core.database import get_master_db
from ....core.security import hash_password, decode_token, create_token
from ....services.tenant_provisioner import provision_tenant, deprovision_tenant
from ....core.tenant import invalidate_tenant_cache  # per worker; other workers refresh within 60 s
from ....core.config import settings
import aiofiles, os, uuid
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError

router = APIRouter(prefix="/superadmin", tags=["superadmin"])
oauth2 = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/superadmin/login")

async def require_superadmin(token: str = Depends(oauth2)):
    try:
        payload = decode_token(token)
        if payload.get("role") != "superadmin":
            raise HTTPException(status_code=403, detail="Superadmin only")
        return payload
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

class CreateTenantRequest(BaseModel):
    slug: str
    company_name: str
    plan: Optional[str] = "starter"
    max_employees: Optional[int] = 50
    admin_email: str
    admin_name: str
    admin_password: str

class UpdateTenantRequest(BaseModel):
    is_active: Optional[bool] = None
    plan: Optional[str] = None
    max_employees: Optional[int] = None
    name: Optional[str] = None

@router.get("/dashboard")
async def dashboard(sa = Depends(require_superadmin), db: AsyncSession = Depends(get_master_db)):
    tenants = await db.execute(text(
        "SELECT id, slug, name, plan, max_employees, is_active, created_at, expires_at FROM tenants ORDER BY created_at DESC"
    ))
    total_billing = await db.execute(text("SELECT COALESCE(SUM(amount),0) as total FROM billing_events"))
    return {
        "tenants": [dict(r) for r in tenants.mappings()],
        "total_revenue": float(total_billing.scalar()),
        "copyright": settings.COPYRIGHT
    }

@router.post("/tenants")
async def create_tenant(req: CreateTenantRequest, sa = Depends(require_superadmin),
                        db: AsyncSession = Depends(get_master_db)):
    creds = await provision_tenant(req.slug, req.company_name, db)
    # Update plan + max_employees
    await db.execute(text(
        "UPDATE tenants SET plan=:plan, max_employees=:me WHERE slug=:slug"
    ), {"plan": req.plan, "me": req.max_employees, "slug": creds["slug"]})
    await db.commit()

    # Create first admin user in tenant DB
    from ....core.database import get_tenant_engine
    _, SM = await get_tenant_engine(creds["db_name"], creds["db_user"], creds["db_pass"])
    async with SM() as ts:
        await ts.execute(text("""
            INSERT INTO users (email, hashed_pass, full_name, role)
            VALUES (:email, :pass, :name, 'admin')
        """), {"email": req.admin_email, "pass": hash_password(req.admin_password),
               "name": req.admin_name})
        await ts.commit()

    return {"message": "Tenant created", "slug": creds["slug"],
            "url": f"https://{creds['slug']}.tr.nexusrajan.com"}

@router.get("/tenants")
async def list_tenants(sa = Depends(require_superadmin), db: AsyncSession = Depends(get_master_db)):
    rows = await db.execute(text(
        "SELECT id, slug, name, plan, max_employees, is_active, created_at FROM tenants ORDER BY name"
    ))
    return [dict(r) for r in rows.mappings()]

@router.get("/tenants/{slug}")
async def get_tenant(slug: str, sa = Depends(require_superadmin), db: AsyncSession = Depends(get_master_db)):
    row = await db.execute(text("SELECT * FROM tenants WHERE slug=:s"), {"s": slug})
    t = row.mappings().first()
    if not t: raise HTTPException(404, "Not found")
    billing = await db.execute(text(
        "SELECT * FROM billing_events WHERE tenant_id=:id ORDER BY created_at DESC LIMIT 20"
    ), {"id": t["id"]})
    return {"tenant": dict(t), "billing": [dict(r) for r in billing.mappings()]}

@router.patch("/tenants/{slug}")
async def update_tenant(slug: str, req: UpdateTenantRequest, sa = Depends(require_superadmin),
                        db: AsyncSession = Depends(get_master_db)):
    updates = {k: v for k, v in req.dict().items() if v is not None}
    if not updates: return {"message": "Nothing to update"}
    sets = ", ".join(f"{k}=:{k}" for k in updates)
    updates["slug"] = slug
    await db.execute(text(f"UPDATE tenants SET {sets} WHERE slug=:slug"), updates)
    invalidate_tenant_cache(slug)
    await db.commit()
    return {"message": "Updated"}

@router.delete("/tenants/{slug}")
async def delete_tenant(slug: str, sa = Depends(require_superadmin),
                        db: AsyncSession = Depends(get_master_db)):
    await deprovision_tenant(slug, db)
    invalidate_tenant_cache(slug)
    return {"message": f"Tenant {slug} deleted"}

@router.post("/tenants/{slug}/logo")
async def upload_logo(slug: str, file: UploadFile = File(...),
                      sa = Depends(require_superadmin), db: AsyncSession = Depends(get_master_db)):
    ext = file.filename.split(".")[-1].lower()
    if ext not in ("png", "jpg", "jpeg", "svg", "webp"):
        raise HTTPException(400, "Invalid file type")
    fname = f"logo_{slug}_{uuid.uuid4().hex[:8]}.{ext}"
    path = os.path.join(settings.UPLOAD_DIR, "logos", fname)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    async with aiofiles.open(path, "wb") as out:
        await out.write(await file.read())
    url = f"/uploads/logos/{fname}"
    await db.execute(text("UPDATE tenants SET logo_url=:url WHERE slug=:s"), {"url": url, "s": slug})
    await db.commit()
    return {"logo_url": url}

@router.post("/billing/{tenant_id}")
async def add_billing(tenant_id: int, event_type: str, amount: float, description: str,
                      sa = Depends(require_superadmin), db: AsyncSession = Depends(get_master_db)):
    await db.execute(text(
        "INSERT INTO billing_events (tenant_id, event_type, amount, description) VALUES (:tid,:et,:amt,:desc)"
    ), {"tid": tenant_id, "et": event_type, "amt": amount, "desc": description})
    await db.commit()
    return {"message": "Billing event recorded"}
