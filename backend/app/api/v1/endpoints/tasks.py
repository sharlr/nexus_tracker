# NEXUS RAJAN TRACKER PRO — Tasks endpoint (Kanban, checklist, comments, recurring, customer requests)
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from pydantic import BaseModel
from typing import Optional, List
from datetime import date
from ....core.tenant import get_tenant_session
from ....core.auth import get_current_user, require_roles

router = APIRouter(prefix="/tasks", tags=["tasks"])

STATUSES = {"open", "in_progress", "completed", "cancelled"}
PRIORITIES = {"low", "medium", "high"}
PATTERNS = {None, "daily", "weekly", "monthly"}
TASK_MANAGERS = ("admin", "manager", "supervisor")

# Shared SELECT for list + detail
TASK_SELECT = """
    SELECT t.id, t.title, t.description, t.status, t.priority, t.client_id, t.due_date,
           t.is_recurring, t.recur_pattern, t.created_at, t.updated_at, t.created_by,
           t.requested_by_customer, cu.full_name AS requested_by_name,
           c.name AS client_name, cb.full_name AS created_by_name,
           COALESCE((SELECT json_agg(json_build_object('id', u.id, 'full_name', u.full_name,
                                                       'completed_at', ta.completed_at) ORDER BY u.full_name)
                     FROM task_assignments ta JOIN users u ON u.id = ta.employee_id
                     WHERE ta.task_id = t.id), '[]') AS assignees,
           (SELECT COUNT(*) FROM task_checklist k WHERE k.task_id = t.id) AS checklist_total,
           (SELECT COUNT(*) FROM task_checklist k WHERE k.task_id = t.id AND k.is_done) AS checklist_done,
           (SELECT COUNT(*) FROM task_comments tc WHERE tc.task_id = t.id) AS comment_count
    FROM tasks t
    LEFT JOIN clients c ON c.id = t.client_id
    LEFT JOIN users cb ON cb.id = t.created_by
    LEFT JOIN customer_users cu ON cu.id = t.requested_by_customer
"""


class CreateTaskRequest(BaseModel):
    title: str
    description: Optional[str] = None
    priority: str = "medium"
    client_id: Optional[int] = None
    due_date: Optional[date] = None
    assignee_ids: List[int] = []
    is_recurring: bool = False
    recur_pattern: Optional[str] = None
    supervisor_id: Optional[int] = None
    checklist: List[str] = []


class UpdateTaskRequest(BaseModel):
    status: Optional[str] = None
    priority: Optional[str] = None
    due_date: Optional[date] = None
    title: Optional[str] = None
    description: Optional[str] = None
    client_id: Optional[int] = None
    is_recurring: Optional[bool] = None
    recur_pattern: Optional[str] = None
    assignee_ids: Optional[List[int]] = None


class CommentRequest(BaseModel):
    content: str


class ChecklistItemRequest(BaseModel):
    item: str


class ChecklistUpdateRequest(BaseModel):
    is_done: Optional[bool] = None
    item: Optional[str] = None


def _validate(priority=None, status=None, pattern="__unset__"):
    if priority is not None and priority not in PRIORITIES:
        raise HTTPException(400, "Invalid priority")
    if status is not None and status not in STATUSES:
        raise HTTPException(400, "Invalid status")
    if pattern != "__unset__" and pattern not in PATTERNS:
        raise HTTPException(400, "Invalid recurrence pattern")


async def _is_assigned(db, task_id: int, emp_id: int) -> bool:
    r = await db.execute(text("SELECT 1 FROM task_assignments WHERE task_id=:t AND employee_id=:e"),
                         {"t": task_id, "e": emp_id})
    return r.scalar() is not None


async def _set_assignees(db, task_id: int, ids: List[int], by: int):
    await db.execute(text("DELETE FROM task_assignments WHERE task_id=:t AND NOT (employee_id = ANY(:ids))"),
                     {"t": task_id, "ids": ids})
    for eid in ids:
        await db.execute(text("""
            INSERT INTO task_assignments (task_id, employee_id, assigned_by)
            SELECT :t, id, :by FROM users WHERE id = :e AND is_active AND feat_tasks IS NOT FALSE
            ON CONFLICT DO NOTHING
        """), {"t": task_id, "e": eid, "by": by})


@router.get("")
async def list_tasks(status: Optional[str] = None, db: AsyncSession = Depends(get_tenant_session),
                     user=Depends(get_current_user)):
    emp_id = int(user["sub"])
    where = "WHERE 1=1"
    params = {"eid": emp_id}
    if user.get("role") == "field_employee":
        where += """ AND EXISTS (SELECT 1 FROM task_assignments ta WHERE ta.task_id = t.id AND ta.employee_id = :eid)
                     AND (SELECT feat_tasks FROM users WHERE id = :eid) IS NOT FALSE"""
    if status:
        _validate(status=status)
        where += " AND t.status = CAST(:status AS task_status)"; params["status"] = status
    rows = await db.execute(text(f"{TASK_SELECT} {where} ORDER BY t.due_date NULLS LAST, t.priority DESC, t.id DESC"), params)
    return [dict(r) for r in rows.mappings()]


@router.get("/{task_id}")
async def get_task(task_id: int, db: AsyncSession = Depends(get_tenant_session), user=Depends(get_current_user)):
    if user.get("role") == "field_employee" and not await _is_assigned(db, task_id, int(user["sub"])):
        raise HTTPException(404, "Task not found")
    row = (await db.execute(text(f"{TASK_SELECT} WHERE t.id = :id"), {"id": task_id})).mappings().first()
    if not row:
        raise HTTPException(404, "Task not found")
    checklist = await db.execute(text(
        "SELECT id, item, is_done, position FROM task_checklist WHERE task_id=:t ORDER BY position, id"), {"t": task_id})
    return {**dict(row), "checklist": [dict(r) for r in checklist.mappings()],
            "comments": await _comments(db, task_id)}


@router.post("")
async def create_task(req: CreateTaskRequest, db: AsyncSession = Depends(get_tenant_session),
                      user=Depends(require_roles(*TASK_MANAGERS))):
    _validate(priority=req.priority, pattern=req.recur_pattern if req.is_recurring else None)
    if not req.title.strip():
        raise HTTPException(400, "Title is required")
    row = await db.execute(text("""
        INSERT INTO tasks (title, description, priority, client_id, due_date, is_recurring,
                           recur_pattern, created_by)
        VALUES (:title, :desc, CAST(:pri AS task_priority), :cid, :due, :rec, :rpat, :by) RETURNING id
    """), {"title": req.title.strip(), "desc": req.description, "pri": req.priority, "cid": req.client_id,
           "due": req.due_date, "rec": req.is_recurring,
           "rpat": req.recur_pattern if req.is_recurring else None, "by": int(user["sub"])})
    task_id = row.scalar()
    await _set_assignees(db, task_id, req.assignee_ids, int(user["sub"]))
    for i, item in enumerate(i for i in req.checklist if i.strip()):
        await db.execute(text("INSERT INTO task_checklist (task_id, item, position) VALUES (:t, :i, :p)"),
                         {"t": task_id, "i": item.strip(), "p": i})
    await db.commit()
    return {"task_id": task_id}


@router.patch("/{task_id}")
async def update_task(task_id: int, req: UpdateTaskRequest, db: AsyncSession = Depends(get_tenant_session),
                      user=Depends(get_current_user)):
    role = user.get("role")
    data = req.dict(exclude_unset=True)
    if role == "field_employee":
        if set(data) - {"status"} or not await _is_assigned(db, task_id, int(user["sub"])):
            raise HTTPException(403, "You can only change the status of your own tasks")
    elif role not in TASK_MANAGERS:
        raise HTTPException(403, "Insufficient permissions")
    _validate(priority=data.get("priority"), status=data.get("status"),
              pattern=data["recur_pattern"] if "recur_pattern" in data else "__unset__")

    assignees = data.pop("assignee_ids", None)
    casts = {"status": "task_status", "priority": "task_priority"}
    sets = [f"{k}=" + (f"CAST(:{k} AS {casts[k]})" if k in casts else f":{k}") for k in data]
    if sets:
        await db.execute(text(f"UPDATE tasks SET {', '.join(sets)}, updated_at=NOW() WHERE id=:tid"),
                         {**data, "tid": task_id})
    if data.get("status") == "completed":
        await db.execute(text("UPDATE task_assignments SET completed_at=NOW() WHERE task_id=:t AND completed_at IS NULL"),
                         {"t": task_id})
    if assignees is not None:
        await _set_assignees(db, task_id, assignees, int(user["sub"]))
    await db.commit()
    return {"message": "Updated"}


@router.post("/{task_id}/complete")
async def complete_task(task_id: int, db: AsyncSession = Depends(get_tenant_session),
                        user=Depends(get_current_user)):
    emp_id = int(user["sub"])
    await db.execute(text("""
        UPDATE task_assignments SET completed_at=NOW()
        WHERE task_id=:tid AND employee_id=:eid
    """), {"tid": task_id, "eid": emp_id})
    # If all assignees done, mark task complete
    pending = await db.execute(text("""
        SELECT COUNT(*) FROM task_assignments WHERE task_id=:tid AND completed_at IS NULL
    """), {"tid": task_id})
    if pending.scalar() == 0:
        await db.execute(text("UPDATE tasks SET status='completed', updated_at=NOW() WHERE id=:tid"), {"tid": task_id})
    await db.commit()
    return {"message": "Marked complete"}


# ── Checklist ─────────────────────────────────────────────────────────────
@router.post("/{task_id}/checklist")
async def add_checklist_item(task_id: int, req: ChecklistItemRequest, db: AsyncSession = Depends(get_tenant_session),
                             user=Depends(require_roles(*TASK_MANAGERS))):
    if not req.item.strip():
        raise HTTPException(400, "Item is required")
    row = await db.execute(text("""
        INSERT INTO task_checklist (task_id, item, position)
        VALUES (:t, :i, (SELECT COALESCE(MAX(position), -1) + 1 FROM task_checklist WHERE task_id = :t))
        RETURNING id
    """), {"t": task_id, "i": req.item.strip()})
    await db.commit()
    return {"id": row.scalar()}


@router.patch("/checklist/{item_id}")
async def update_checklist_item(item_id: int, req: ChecklistUpdateRequest,
                                db: AsyncSession = Depends(get_tenant_session), user=Depends(get_current_user)):
    task_id = (await db.execute(text("SELECT task_id FROM task_checklist WHERE id=:id"), {"id": item_id})).scalar()
    if task_id is None:
        raise HTTPException(404, "Checklist item not found")
    if user.get("role") == "field_employee":
        if req.item is not None or not await _is_assigned(db, task_id, int(user["sub"])):
            raise HTTPException(403, "Insufficient permissions")
    elif user.get("role") not in TASK_MANAGERS:
        raise HTTPException(403, "Insufficient permissions")
    data = req.dict(exclude_unset=True)
    if data:
        await db.execute(text(f"UPDATE task_checklist SET {', '.join(f'{k}=:{k}' for k in data)} WHERE id=:id"),
                         {**data, "id": item_id})
        await db.commit()
    return {"message": "Updated"}


@router.delete("/checklist/{item_id}")
async def delete_checklist_item(item_id: int, db: AsyncSession = Depends(get_tenant_session),
                                user=Depends(require_roles(*TASK_MANAGERS))):
    await db.execute(text("DELETE FROM task_checklist WHERE id=:id"), {"id": item_id})
    await db.commit()
    return {"message": "Deleted"}


# ── Comments (staff + customers) ──────────────────────────────────────────
async def _comments(db, task_id: int):
    rows = await db.execute(text("""
        SELECT tc.id, tc.content, tc.posted_at,
               COALESCE(u.full_name, cu.full_name) AS author,
               CASE WHEN tc.customer_user_id IS NOT NULL THEN 'customer' ELSE u.role::text END AS author_role,
               tc.user_id, tc.customer_user_id
        FROM task_comments tc
        LEFT JOIN users u ON u.id = tc.user_id
        LEFT JOIN customer_users cu ON cu.id = tc.customer_user_id
        WHERE tc.task_id = :tid ORDER BY tc.posted_at
    """), {"tid": task_id})
    return [dict(r) for r in rows.mappings()]


@router.post("/{task_id}/comments")
async def add_comment(task_id: int, req: CommentRequest, db: AsyncSession = Depends(get_tenant_session),
                      user=Depends(get_current_user)):
    if not req.content.strip():
        raise HTTPException(400, "Comment is empty")
    if user.get("role") == "field_employee" and not await _is_assigned(db, task_id, int(user["sub"])):
        raise HTTPException(403, "You can only comment on your own tasks")
    row = await db.execute(text("""
        INSERT INTO task_comments (task_id, user_id, content)
        VALUES (:tid, :uid, :content) RETURNING id, posted_at
    """), {"tid": task_id, "uid": int(user["sub"]), "content": req.content.strip()})
    r = row.mappings().first()
    await db.commit()
    return {"id": r["id"], "posted_at": r["posted_at"]}


@router.get("/{task_id}/comments")
async def get_comments(task_id: int, db: AsyncSession = Depends(get_tenant_session),
                       user=Depends(get_current_user)):
    if user.get("role") == "field_employee" and not await _is_assigned(db, task_id, int(user["sub"])):
        raise HTTPException(404, "Task not found")
    return await _comments(db, task_id)
