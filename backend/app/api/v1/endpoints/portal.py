# NEXUS RAJAN TRACKER PRO — Customer portal API
# Customers log in with their registered email; every query is scoped to the client in their token.
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from pydantic import BaseModel
from typing import Optional
from datetime import date
from ....core.tenant import get_tenant_session, resolve_tenant
from ....core.auth import get_current_user
from ....core.security import verify_password, create_token
from .tasks import TASK_SELECT, _comments

router = APIRouter(prefix="/portal", tags=["portal"])


async def require_customer(user=Depends(get_current_user)) -> dict:
    if user.get("role") != "customer":
        raise HTTPException(403, "Customer portal only")
    return user


class ServiceRequest(BaseModel):
    title: str
    description: Optional[str] = None
    priority: str = "medium"
    due_date: Optional[date] = None


class CommentRequest(BaseModel):
    content: str


@router.post("/login")
async def portal_login(form: OAuth2PasswordRequestForm = Depends(), tenant: dict = Depends(resolve_tenant),
                       db: AsyncSession = Depends(get_tenant_session)):
    row = await db.execute(text("""
        SELECT cu.id, cu.hashed_pass, cu.full_name, cu.language, cu.client_id, c.name AS client_name
        FROM customer_users cu JOIN clients c ON c.id = cu.client_id
        WHERE lower(cu.email) = lower(:e) AND cu.is_active AND c.is_active
    """), {"e": form.username})
    cu = row.mappings().first()
    if not cu or not verify_password(form.password, cu["hashed_pass"]):
        raise HTTPException(401, "Invalid credentials")
    token = create_token({"sub": str(cu["id"]), "role": "customer", "client_id": cu["client_id"],
                          "tenant": tenant["slug"], "tenant_id": tenant["id"]})
    return {"access_token": token, "token_type": "bearer", "role": "customer",
            "full_name": cu["full_name"], "language": cu["language"], "client_name": cu["client_name"],
            "tenant_name": tenant["name"], "tenant_logo": tenant["logo_url"]}


@router.get("/me")
async def me(db: AsyncSession = Depends(get_tenant_session), cu=Depends(require_customer)):
    row = await db.execute(text("""
        SELECT cu.id, cu.full_name, cu.email, cu.created_at, c.name AS client_name, c.address, c.contact_person
        FROM customer_users cu JOIN clients c ON c.id = cu.client_id WHERE cu.id = :id
    """), {"id": int(cu["sub"])})
    return dict(row.mappings().first())


async def _own_task(db, task_id: int, client_id: int):
    row = (await db.execute(text(f"{TASK_SELECT} WHERE t.id = :id AND t.client_id = :c"),
                            {"id": task_id, "c": client_id})).mappings().first()
    if not row:
        raise HTTPException(404, "Task not found")
    return dict(row)


@router.get("/tasks")
async def my_tasks(db: AsyncSession = Depends(get_tenant_session), cu=Depends(require_customer)):
    rows = await db.execute(text(f"""
        {TASK_SELECT} WHERE t.client_id = :c AND t.status <> 'cancelled'
        ORDER BY CASE t.status WHEN 'in_progress' THEN 0 WHEN 'open' THEN 1 ELSE 2 END, t.due_date NULLS LAST
    """), {"c": cu["client_id"]})
    return [dict(r) for r in rows.mappings()]


@router.get("/tasks/{task_id}")
async def task_detail(task_id: int, db: AsyncSession = Depends(get_tenant_session), cu=Depends(require_customer)):
    task = await _own_task(db, task_id, cu["client_id"])
    checklist = await db.execute(text(
        "SELECT id, item, is_done FROM task_checklist WHERE task_id=:t ORDER BY position, id"), {"t": task_id})
    # shortcut: materials are recorded per visit, not per task, so show what the task's assignees delivered
    # to this client while the task was open. Upgrade when visits get a task_id column.
    materials = await db.execute(text("""
        SELECT md.item_name, SUM(md.quantity) AS quantity, md.unit
        FROM material_deliveries md JOIN client_visits cv ON cv.id = md.visit_id
        WHERE cv.client_id = :c AND md.created_at >= :since
          AND (CAST(:done AS timestamptz) IS NULL OR md.created_at <= CAST(:done AS timestamptz) + interval '1 day')
          AND md.employee_id IN (SELECT employee_id FROM task_assignments WHERE task_id = :t)
        GROUP BY md.item_name, md.unit ORDER BY md.item_name
    """),
        {"c": cu["client_id"], "since": task["created_at"], "t": task_id,
         "done": task["updated_at"] if task["status"] == "completed" else None})
    return {**task, "checklist": [dict(r) for r in checklist.mappings()],
            "materials": [dict(r) for r in materials.mappings()],
            "comments": await _comments(db, task_id)}


@router.post("/tasks/{task_id}/comments")
async def comment(task_id: int, req: CommentRequest, db: AsyncSession = Depends(get_tenant_session),
                  cu=Depends(require_customer)):
    await _own_task(db, task_id, cu["client_id"])
    if not req.content.strip():
        raise HTTPException(400, "Comment is empty")
    row = await db.execute(text("""
        INSERT INTO task_comments (task_id, customer_user_id, content) VALUES (:t, :cu, :c) RETURNING id, posted_at
    """), {"t": task_id, "cu": int(cu["sub"]), "c": req.content.strip()})
    r = row.mappings().first()
    await db.commit()
    return {"id": r["id"], "posted_at": r["posted_at"]}


@router.post("/requests")
async def request_service(req: ServiceRequest, db: AsyncSession = Depends(get_tenant_session),
                          cu=Depends(require_customer)):
    if not req.title.strip():
        raise HTTPException(400, "Title is required")
    if req.priority not in ("low", "medium", "high"):
        raise HTTPException(400, "Invalid priority")
    row = await db.execute(text("""
        INSERT INTO tasks (title, description, priority, client_id, due_date, requested_by_customer)
        VALUES (:t, :d, CAST(:p AS task_priority), :c, :due, :cu) RETURNING id
    """), {"t": req.title.strip(), "d": req.description, "p": req.priority, "c": cu["client_id"],
           "due": req.due_date, "cu": int(cu["sub"])})
    await db.commit()
    return {"task_id": row.scalar()}


@router.get("/visits")
async def visit_history(db: AsyncSession = Depends(get_tenant_session), cu=Depends(require_customer)):
    rows = await db.execute(text("""
        SELECT cv.id, cv.checked_in_at, cv.checked_out_at, cv.rating, cv.notes, u.full_name AS employee,
               EXTRACT(EPOCH FROM (cv.checked_out_at - cv.checked_in_at))/60 AS duration_minutes,
               COALESCE((SELECT json_agg(json_build_object('item_name', md.item_name, 'quantity', md.quantity,
                                                           'unit', md.unit))
                         FROM material_deliveries md WHERE md.visit_id = cv.id), '[]') AS materials
        FROM client_visits cv JOIN users u ON u.id = cv.employee_id
        WHERE cv.client_id = :c ORDER BY cv.checked_in_at DESC LIMIT 200
    """), {"c": cu["client_id"]})
    return [dict(r) for r in rows.mappings()]
