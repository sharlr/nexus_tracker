# NEXUS RAJAN TRACKER PRO — Client visits, comments, photos, materials
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from pydantic import BaseModel
from typing import Optional, List
from datetime import date
from ....core.tenant import get_tenant_session
from ....core.security import decode_token
from ....core.config import settings
import aiofiles, os, uuid
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError

router = APIRouter(prefix="/visits", tags=["visits"])
oauth2 = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")

async def get_current_user(token: str = Depends(oauth2)):
    try: return decode_token(token)
    except JWTError: raise HTTPException(401)

class StartVisitRequest(BaseModel):
    client_id: int
    latitude: float
    longitude: float
    shift_id: Optional[int] = None

class EndVisitRequest(BaseModel):
    rating: Optional[int] = None
    notes: Optional[str] = None
    latitude: float
    longitude: float
    signature_url: Optional[str] = None

class CommentRequest(BaseModel):
    content: str

class MaterialRequest(BaseModel):
    item_name: str
    quantity: Optional[float] = None
    unit: Optional[str] = None

@router.get("/clients")
async def list_clients(db: AsyncSession = Depends(get_tenant_session), user = Depends(get_current_user)):
    rows = await db.execute(text(
        "SELECT id, name, address, latitude, longitude, geofence_radius FROM clients WHERE is_active=TRUE ORDER BY name"
    ))
    return [dict(r) for r in rows.mappings()]

@router.post("/start")
async def start_visit(req: StartVisitRequest, db: AsyncSession = Depends(get_tenant_session),
                      user = Depends(get_current_user)):
    emp_id = int(user["sub"])
    allowed = await db.execute(text("SELECT feat_visits FROM users WHERE id=:id"), {"id": emp_id})
    if allowed.scalar() is False:
        raise HTTPException(403, "Visit logging is turned off for your account")
    row = await db.execute(text("""
        INSERT INTO client_visits (employee_id, client_id, shift_id, checkin_lat, checkin_lng)
        VALUES (:eid, :cid, :sid, :lat, :lng) RETURNING id
    """), {"eid": emp_id, "cid": req.client_id, "sid": req.shift_id,
           "lat": req.latitude, "lng": req.longitude})
    await db.commit()
    return {"visit_id": row.scalar(), "message": "Visit started"}

@router.post("/{visit_id}/end")
async def end_visit(visit_id: int, req: EndVisitRequest, db: AsyncSession = Depends(get_tenant_session),
                    user = Depends(get_current_user)):
    emp_id = int(user["sub"])
    if req.rating is not None and not 1 <= req.rating <= 5:
        raise HTTPException(400, "Rating must be between 1 and 5")
    await db.execute(text("""
        UPDATE client_visits SET checked_out_at=NOW(), checkout_lat=:lat, checkout_lng=:lng,
            rating=:rating, notes=:notes, signature_url=:sig, is_active=FALSE
        WHERE id=:vid AND employee_id=:eid
    """), {"lat": req.latitude, "lng": req.longitude, "rating": req.rating,
           "notes": req.notes, "sig": req.signature_url, "vid": visit_id, "eid": emp_id})
    await db.commit()
    return {"message": "Visit completed"}

@router.get("/today")
async def today_visits(db: AsyncSession = Depends(get_tenant_session), user = Depends(get_current_user)):
    emp_id = int(user["sub"])
    rows = await db.execute(text("""
        SELECT cv.id, c.name as client, cv.checked_in_at, cv.checked_out_at,
               cv.rating, cv.notes, cv.is_active,
               cv.checkin_lat as latitude, cv.checkin_lng as longitude
        FROM client_visits cv JOIN clients c ON c.id = cv.client_id
        WHERE cv.employee_id=:eid AND DATE(cv.checked_in_at)=:dt
        ORDER BY cv.checked_in_at
    """), {"eid": emp_id, "dt": date.today()})
    return [dict(r) for r in rows.mappings()]

@router.get("/{visit_id}/full")
async def get_visit_full(visit_id: int, db: AsyncSession = Depends(get_tenant_session),
                          user = Depends(get_current_user)):
    visit = await db.execute(text("""
        SELECT cv.*, c.name as client_name, u.full_name as employee_name
        FROM client_visits cv JOIN clients c ON c.id=cv.client_id
        JOIN users u ON u.id=cv.employee_id WHERE cv.id=:vid
    """), {"vid": visit_id})
    v = visit.mappings().first()
    if not v: raise HTTPException(404, "Visit not found")
    comments = await db.execute(text("""
        SELECT vc.id, vc.content, vc.posted_at, u.full_name as author
        FROM visit_comments vc JOIN users u ON u.id=vc.employee_id
        WHERE vc.visit_id=:vid ORDER BY vc.posted_at
    """), {"vid": visit_id})
    photos = await db.execute(text("""
        SELECT vp.id, vp.file_url, vp.caption, vp.latitude, vp.longitude, vp.captured_at,
               u.full_name as author
        FROM visit_photos vp JOIN users u ON u.id=vp.employee_id
        WHERE vp.visit_id=:vid ORDER BY vp.captured_at
    """), {"vid": visit_id})
    materials = await db.execute(text("""
        SELECT id, item_name, quantity, unit, created_at FROM material_deliveries
        WHERE visit_id=:vid ORDER BY created_at
    """), {"vid": visit_id})
    return {
        "visit": dict(v),
        "comments": [dict(r) for r in comments.mappings()],
        "photos": [dict(r) for r in photos.mappings()],
        "materials": [dict(r) for r in materials.mappings()]
    }

@router.post("/{visit_id}/comments")
async def add_comment(visit_id: int, req: CommentRequest,
                      db: AsyncSession = Depends(get_tenant_session),
                      user = Depends(get_current_user)):
    emp_id = int(user["sub"])
    row = await db.execute(text("""
        INSERT INTO visit_comments (visit_id, employee_id, content)
        VALUES (:vid, :eid, :content) RETURNING id, posted_at
    """), {"vid": visit_id, "eid": emp_id, "content": req.content})
    result = row.mappings().first()
    await db.commit()
    return {"id": result["id"], "posted_at": result["posted_at"]}

@router.post("/{visit_id}/photos")
async def add_photo(visit_id: int, file: UploadFile = File(...),
                    caption: Optional[str] = None,
                    latitude: Optional[float] = None, longitude: Optional[float] = None,
                    db: AsyncSession = Depends(get_tenant_session),
                    user = Depends(get_current_user)):
    emp_id = int(user["sub"])
    ext = file.filename.split(".")[-1].lower()
    if ext not in ("jpg","jpeg","png","webp","heic"):
        raise HTTPException(400, "Invalid image type")
    fname = f"visit_{visit_id}_{uuid.uuid4().hex[:10]}.{ext}"
    path = os.path.join(settings.UPLOAD_DIR, "visits", fname)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    async with aiofiles.open(path, "wb") as out:
        await out.write(await file.read())
    url = f"/uploads/visits/{fname}"
    row = await db.execute(text("""
        INSERT INTO visit_photos (visit_id, employee_id, file_url, caption, latitude, longitude)
        VALUES (:vid, :eid, :url, :cap, :lat, :lng) RETURNING id, captured_at
    """), {"vid": visit_id, "eid": emp_id, "url": url, "cap": caption,
           "lat": latitude, "lng": longitude})
    result = row.mappings().first()
    await db.commit()
    return {"id": result["id"], "file_url": url, "captured_at": result["captured_at"]}

@router.post("/{visit_id}/materials")
async def add_material(visit_id: int, materials: List[MaterialRequest],
                       db: AsyncSession = Depends(get_tenant_session),
                       user = Depends(get_current_user)):
    emp_id = int(user["sub"])
    for m in materials:
        await db.execute(text("""
            INSERT INTO material_deliveries (visit_id, employee_id, item_name, quantity, unit)
            VALUES (:vid, :eid, :item, :qty, :unit)
        """), {"vid": visit_id, "eid": emp_id, "item": m.item_name, "qty": m.quantity, "unit": m.unit})
    await db.commit()
    return {"message": f"{len(materials)} materials recorded"}


@router.post("/{visit_id}/signature")
async def add_signature(visit_id: int, file: UploadFile = File(...),
                        db: AsyncSession = Depends(get_tenant_session),
                        user = Depends(get_current_user)):
    """Customer signature captured on the phone (PNG). Only the visit's own employee can attach it."""
    emp_id = int(user["sub"])
    owner = (await db.execute(text("SELECT employee_id FROM client_visits WHERE id=:v"), {"v": visit_id})).scalar()
    if owner is None:
        raise HTTPException(404, "Visit not found")
    if owner != emp_id:
        raise HTTPException(403, "Insufficient permissions")
    data = await file.read()
    if len(data) > 2_000_000 or not data.startswith(b"\x89PNG"):
        raise HTTPException(400, "Invalid signature image")
    fname = f"signature_{visit_id}_{uuid.uuid4().hex[:10]}.png"
    path = os.path.join(settings.UPLOAD_DIR, "visits", fname)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    async with aiofiles.open(path, "wb") as out:
        await out.write(data)
    url = f"/uploads/visits/{fname}"
    await db.execute(text("UPDATE client_visits SET signature_url=:u WHERE id=:v"), {"u": url, "v": visit_id})
    await db.commit()
    return {"signature_url": url}
