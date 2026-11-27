# NEXUS RAJAN TRACKER PRO — Client management + customer portal accounts
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from pydantic import BaseModel, field_validator
from typing import Optional, List
from ....core.tenant import get_tenant_session
from ....core.auth import require_roles, STAFF, MANAGERS
from ....core.security import hash_password

router = APIRouter(prefix="/clients", tags=["clients"])

FIELDS = ("name", "address", "latitude", "longitude", "geofence_radius", "phone", "email",
          "contact_person", "notes", "is_active")


class ClientRequest(BaseModel):
    name: Optional[str] = None
    address: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    geofence_radius: Optional[int] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    contact_person: Optional[str] = None
    notes: Optional[str] = None
    is_active: Optional[bool] = None

    @field_validator("latitude")
    @classmethod
    def _lat(cls, v):
        if v is not None and not -90 <= v <= 90:
            raise ValueError("latitude must be between -90 and 90")
        return v

    @field_validator("longitude")
    @classmethod
    def _lng(cls, v):
        if v is not None and not -180 <= v <= 180:
            raise ValueError("longitude must be between -180 and 180")
        return v

    @field_validator("geofence_radius")
    @classmethod
    def _radius(cls, v):
        if v is not None and not 10 <= v <= 5000:
            raise ValueError("geofence radius must be 10-5000 m")
        return v


class PortalUserRequest(BaseModel):
    email: str
    full_name: str
    password: str
    language: str = "en"


@router.get("")
async def list_clients(include_inactive: bool = False, db: AsyncSession = Depends(get_tenant_session),
                       user=Depends(require_roles(*STAFF))):
    rows = await db.execute(text(f"""
        SELECT c.*, v.last_visit, v.visit_count,
               (SELECT COUNT(*) FROM customer_users cu WHERE cu.client_id = c.id AND cu.is_active) AS portal_users,
               (SELECT COUNT(*) FROM tasks t WHERE t.client_id = c.id AND t.status IN ('open','in_progress')) AS open_tasks
        FROM clients c
        LEFT JOIN LATERAL (SELECT MAX(checked_in_at) AS last_visit, COUNT(*) AS visit_count
                           FROM client_visits WHERE client_id = c.id) v ON TRUE
        {"" if include_inactive else "WHERE c.is_active"}
        ORDER BY c.name
    """))
    return [dict(r) for r in rows.mappings()]


async def _insert(db, c: ClientRequest) -> int:
    if not (c.name or "").strip():
        raise HTTPException(400, "Client name is required")
    data = {k: v for k, v in c.dict().items() if v is not None and k in FIELDS}
    data["name"] = data["name"].strip()
    cols = ", ".join(data)
    vals = ", ".join(f":{k}" for k in data)
    return (await db.execute(text(f"INSERT INTO clients ({cols}) VALUES ({vals}) RETURNING id"), data)).scalar()


@router.post("")
async def create_client(req: ClientRequest, db: AsyncSession = Depends(get_tenant_session),
                        user=Depends(require_roles(*MANAGERS))):
    cid = await _insert(db, req)
    await db.commit()
    return {"id": cid}


@router.post("/import")
async def import_clients(rows: List[ClientRequest], db: AsyncSession = Depends(get_tenant_session),
                         user=Depends(require_roles(*MANAGERS))):
    """Bulk import (CSV parsed in the browser). Skips rows whose name already exists."""
    if len(rows) > 5000:
        raise HTTPException(400, "Import at most 5000 clients at a time")
    existing = {r[0].lower() for r in (await db.execute(text("SELECT name FROM clients"))).all()}
    created, skipped = 0, 0
    for r in rows:
        name = (r.name or "").strip()
        if not name or name.lower() in existing:
            skipped += 1
            continue
        await _insert(db, r)
        existing.add(name.lower())
        created += 1
    await db.commit()
    return {"created": created, "skipped": skipped}


@router.patch("/{client_id}")
async def update_client(client_id: int, req: ClientRequest, db: AsyncSession = Depends(get_tenant_session),
                        user=Depends(require_roles(*MANAGERS))):
    data = {k: v for k, v in req.dict(exclude_unset=True).items() if k in FIELDS}
    if "name" in data and not (data["name"] or "").strip():
        raise HTTPException(400, "Client name is required")
    if data:
        await db.execute(text(f"UPDATE clients SET {', '.join(f'{k}=:{k}' for k in data)} WHERE id=:id"),
                         {**data, "id": client_id})
        await db.commit()
    return {"message": "Updated"}


@router.get("/{client_id}/portal-users")
async def list_portal_users(client_id: int, db: AsyncSession = Depends(get_tenant_session),
                            user=Depends(require_roles(*MANAGERS))):
    rows = await db.execute(text("""
        SELECT id, email, full_name, language, is_active, created_at FROM customer_users
        WHERE client_id = :c ORDER BY full_name
    """), {"c": client_id})
    return [dict(r) for r in rows.mappings()]


@router.post("/{client_id}/portal-users")
async def create_portal_user(client_id: int, req: PortalUserRequest, db: AsyncSession = Depends(get_tenant_session),
                             user=Depends(require_roles(*MANAGERS))):
    if len(req.password) < 6:
        raise HTTPException(400, "Password must be at least 6 characters")
    email = req.email.strip().lower()
    if "@" not in email:
        raise HTTPException(400, "Invalid email")
    if (await db.execute(text("SELECT 1 FROM customer_users WHERE lower(email)=:e"), {"e": email})).scalar():
        raise HTTPException(400, "Email already has a portal account")
    row = await db.execute(text("""
        INSERT INTO customer_users (client_id, email, hashed_pass, full_name, language)
        VALUES (:c, :e, :p, :n, :l) RETURNING id
    """), {"c": client_id, "e": email, "p": hash_password(req.password), "n": req.full_name, "l": req.language})
    await db.commit()
    return {"id": row.scalar()}


@router.patch("/portal-users/{portal_user_id}")
async def set_portal_user_active(portal_user_id: int, is_active: bool, db: AsyncSession = Depends(get_tenant_session),
                                 user=Depends(require_roles(*MANAGERS))):
    await db.execute(text("UPDATE customer_users SET is_active=:a WHERE id=:id"), {"a": is_active, "id": portal_user_id})
    await db.commit()
    return {"message": "Updated"}
