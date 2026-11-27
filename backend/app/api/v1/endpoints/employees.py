# NEXUS RAJAN TRACKER PRO — Employee / User management (per-tenant)
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from pydantic import BaseModel
from typing import Optional, List
from ....core.tenant import get_tenant_session, resolve_tenant
from ....core.auth import team_filter
from ....core.security import hash_password, decode_token
from ....core.config import settings
import aiofiles, os, uuid
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError

router = APIRouter(prefix="/employees", tags=["employees"])
oauth2 = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")

async def get_current_user(token: str = Depends(oauth2)):
    try:
        return decode_token(token)
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

def require_roles(*roles):
    async def checker(user=Depends(get_current_user)):
        if user.get("role") not in roles:
            raise HTTPException(403, "Insufficient permissions")
        return user
    return checker

class CreateUserRequest(BaseModel):
    email: str
    full_name: str
    role: str
    password: str
    phone: Optional[str] = None
    department: Optional[str] = None
    branch: Optional[str] = None
    territory: Optional[str] = None
    supervisor_id: Optional[int] = None
    language: Optional[str] = "en"
    gender: Optional[str] = None

class UpdateUserRequest(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    department: Optional[str] = None
    branch: Optional[str] = None
    territory: Optional[str] = None
    supervisor_id: Optional[int] = None
    is_active: Optional[bool] = None
    language: Optional[str] = None
    role: Optional[str] = None
    designation: Optional[str] = None
    feat_gps: Optional[bool] = None
    feat_visits: Optional[bool] = None
    feat_tasks: Optional[bool] = None
    feat_geofence: Optional[bool] = None
    password: Optional[str] = None
    gender: Optional[str] = None

ROLES = {"admin", "manager", "hr", "supervisor", "field_employee"}
GENDERS = {None, "male", "female"}

@router.get("")
async def list_employees(
    role: Optional[str] = None, branch: Optional[str] = None, department: Optional[str] = None,
    db: AsyncSession = Depends(get_tenant_session),
    user = Depends(require_roles("admin", "manager", "hr", "supervisor"))
):
    where = "WHERE 1=1" + team_filter(user)
    params = {}
    if role: where += " AND u.role = :role"; params["role"] = role
    if branch: where += " AND u.branch = :branch"; params["branch"] = branch
    if department: where += " AND u.department = :dept"; params["dept"] = department
    rows = await db.execute(text(f"""
        SELECT u.id, u.email, u.full_name, u.role, u.phone, u.department,
               u.branch, u.territory, u.is_active, u.language, u.avatar_url,
               u.created_at, u.supervisor_id, u.designation,
               u.feat_gps, u.feat_visits, u.feat_tasks, u.feat_geofence, u.gender,
               sup.full_name as supervisor_name, sup.supervisor_id as manager_id,
               mgr.full_name as manager_name
        FROM users u LEFT JOIN users sup ON sup.id = u.supervisor_id
        LEFT JOIN users mgr ON mgr.id = sup.supervisor_id
        {where} ORDER BY u.full_name
    """), params)
    return [dict(r) for r in rows.mappings()]

@router.post("")
async def create_user(req: CreateUserRequest,
                      db: AsyncSession = Depends(get_tenant_session),
                      user = Depends(require_roles("admin", "manager"))):
    if req.role not in ROLES:
        raise HTTPException(400, "Invalid role")
    if req.gender not in GENDERS:
        raise HTTPException(400, "Gender must be male or female")
    if req.role == "admin" and user.get("role") != "admin":
        raise HTTPException(403, "Only an admin can create admin accounts")
    if len(req.password) < 6:
        raise HTTPException(400, "Password must be at least 6 characters")
    existing = await db.execute(text("SELECT id FROM users WHERE email=:e"), {"e": req.email})
    if existing.scalar():
        raise HTTPException(400, "Email already registered")
    row = await db.execute(text("""
        INSERT INTO users (email, hashed_pass, full_name, role, phone, department,
                           branch, territory, supervisor_id, language, gender)
        VALUES (:email, :pass, :name, :role, :phone, :dept, :branch, :territory, :sup, :lang, :gender)
        RETURNING id
    """), {
        "email": req.email, "pass": hash_password(req.password),
        "name": req.full_name, "role": req.role, "phone": req.phone,
        "dept": req.department, "branch": req.branch, "territory": req.territory,
        "sup": req.supervisor_id, "lang": req.language, "gender": req.gender
    })
    await db.commit()
    return {"id": row.scalar(), "message": "User created"}

@router.get("/{user_id}")
async def get_employee(user_id: int, db: AsyncSession = Depends(get_tenant_session),
                       user = Depends(require_roles("admin", "manager", "hr", "supervisor"))):
    row = await db.execute(text("""
        SELECT u.*, sup.full_name as supervisor_name
        FROM users u LEFT JOIN users sup ON sup.id = u.supervisor_id
        WHERE u.id = :id
    """), {"id": user_id})
    emp = row.mappings().first()
    if not emp: raise HTTPException(404, "Employee not found")
    return dict(emp)

@router.patch("/{user_id}")
async def update_employee(user_id: int, req: UpdateUserRequest,
                          db: AsyncSession = Depends(get_tenant_session),
                          user = Depends(require_roles("admin", "manager"))):
    updates = {k: v for k, v in req.dict(exclude_unset=True).items() if v is not None or k in ("supervisor_id", "gender")}
    if not updates: return {"message": "Nothing to update"}
    if "gender" in updates and updates["gender"] not in GENDERS:
        raise HTTPException(400, "Gender must be male or female")
    if "role" in updates and updates["role"] not in ROLES:
        raise HTTPException(400, "Invalid role")
    if user.get("role") != "admin":
        target_role = (await db.execute(text("SELECT role FROM users WHERE id=:id"), {"id": user_id})).scalar()
        if target_role == "admin" or updates.get("role") == "admin":
            raise HTTPException(403, "Only an admin can change admin accounts")
    if updates.get("supervisor_id") == user_id:
        raise HTTPException(400, "An employee cannot supervise themselves")
    if "password" in updates:
        if len(updates["password"]) < 6:
            raise HTTPException(400, "Password must be at least 6 characters")
        updates["hashed_pass"] = hash_password(updates.pop("password"))
    field_map = {"full_name":"full_name","phone":"phone","department":"department",
                 "branch":"branch","territory":"territory","supervisor_id":"supervisor_id",
                 "is_active":"is_active","language":"language","role":"role",
                 "designation":"designation","feat_gps":"feat_gps","feat_visits":"feat_visits",
                 "feat_tasks":"feat_tasks","feat_geofence":"feat_geofence","hashed_pass":"hashed_pass",
                 "gender":"gender"}
    sets = ", ".join(f"{field_map[k]}=" + (f"CAST(:{k} AS user_role)" if k == "role" else f":{k}")
                     for k in updates if k in field_map)
    updates["uid"] = user_id
    await db.execute(text(f"UPDATE users SET {sets}, updated_at=NOW() WHERE id=:uid"), updates)
    await db.commit()
    return {"message": "Updated"}

@router.post("/{user_id}/avatar")
async def upload_avatar(user_id: int, file: UploadFile = File(...),
                        db: AsyncSession = Depends(get_tenant_session),
                        user = Depends(get_current_user)):
    ext = file.filename.split(".")[-1].lower()
    fname = f"avatar_{user_id}_{uuid.uuid4().hex[:8]}.{ext}"
    path = os.path.join(settings.UPLOAD_DIR, "avatars", fname)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    async with aiofiles.open(path, "wb") as out:
        await out.write(await file.read())
    url = f"/uploads/avatars/{fname}"
    await db.execute(text("UPDATE users SET avatar_url=:url WHERE id=:id"), {"url": url, "id": user_id})
    await db.commit()
    return {"avatar_url": url}

@router.get("/{user_id}/live-status")
async def get_live_status(user_id: int, db: AsyncSession = Depends(get_tenant_session),
                          user = Depends(require_roles("admin","manager","hr","supervisor"))):
    from datetime import date
    ping = await db.execute(text("""
        SELECT latitude, longitude, battery_level, gps_enabled, recorded_at
        FROM location_pings WHERE employee_id=:eid
        ORDER BY recorded_at DESC LIMIT 1
    """), {"eid": user_id})
    p = ping.mappings().first()
    shift = await db.execute(text("""
        SELECT checked_in_at, checked_out_at, is_active, total_km, total_minutes
        FROM shifts WHERE employee_id=:eid AND shift_date=:dt ORDER BY id DESC LIMIT 1
    """), {"eid": user_id, "dt": date.today()})
    s = shift.mappings().first()
    duty = await db.execute(text("""
        SELECT duty_type, start_time, end_time FROM duty_schedules
        WHERE employee_id=:eid AND schedule_date=:dt
    """), {"eid": user_id, "dt": date.today()})
    d = duty.mappings().first()
    return {
        "last_ping": dict(p) if p else None,
        "shift": dict(s) if s else None,
        "duty": dict(d) if d else None
    }
