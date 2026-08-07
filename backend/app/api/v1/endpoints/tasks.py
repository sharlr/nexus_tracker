# NEXUS RAJAN TRACKER PRO — Tasks endpoint
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from pydantic import BaseModel
from typing import Optional, List
from datetime import date
from ....core.tenant import get_tenant_session
from ....core.security import decode_token
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError

router = APIRouter(prefix="/tasks", tags=["tasks"])
oauth2 = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")
async def get_current_user(token: str = Depends(oauth2)):
    try: return decode_token(token)
    except JWTError: raise HTTPException(401)
def require_roles(*roles):
    async def c(u=Depends(get_current_user)):
        if u.get("role") not in roles: raise HTTPException(403)
        return u
    return c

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

class UpdateTaskRequest(BaseModel):
    status: Optional[str] = None
    priority: Optional[str] = None
    due_date: Optional[date] = None

class CommentRequest(BaseModel):
    content: str

@router.get("")
async def list_tasks(status: Optional[str]=None, db: AsyncSession = Depends(get_tenant_session),
                     user = Depends(get_current_user)):
    emp_id = int(user["sub"])
    role = user.get("role")
    where = "WHERE 1=1"
    params = {"eid": emp_id}
    if role == "field_employee":
        where += " AND ta.employee_id = :eid"
    if status: where += " AND t.status = :status"; params["status"] = status
    rows = await db.execute(text(f"""
        SELECT DISTINCT t.id, t.title, t.description, t.status, t.priority,
               t.due_date, t.is_recurring, t.created_at,
               c.name as client_name
        FROM tasks t
        LEFT JOIN task_assignments ta ON ta.task_id = t.id
        LEFT JOIN clients c ON c.id = t.client_id
        {where} ORDER BY t.due_date, t.priority DESC
    """), params)
    return [dict(r) for r in rows.mappings()]

@router.post("")
async def create_task(req: CreateTaskRequest,
                      db: AsyncSession = Depends(get_tenant_session),
                      user = Depends(require_roles("admin","manager","supervisor"))):
    row = await db.execute(text("""
        INSERT INTO tasks (title, description, priority, client_id, due_date, is_recurring,
                           recur_pattern, created_by)
        VALUES (:title,:desc,:pri,:cid,:due,:rec,:rpat,:by) RETURNING id
    """), {"title":req.title,"desc":req.description,"pri":req.priority,"cid":req.client_id,
           "due":req.due_date,"rec":req.is_recurring,"rpat":req.recur_pattern,
           "by":int(user["sub"])})
    task_id = row.scalar()
    for eid in req.assignee_ids:
        await db.execute(text("""
            INSERT INTO task_assignments (task_id, employee_id, assigned_by)
            VALUES (:tid,:eid,:by) ON CONFLICT DO NOTHING
        """), {"tid":task_id,"eid":eid,"by":int(user["sub"])})
    await db.commit()
    return {"task_id": task_id}

@router.patch("/{task_id}")
async def update_task(task_id: int, req: UpdateTaskRequest,
                      db: AsyncSession = Depends(get_tenant_session),
                      user = Depends(get_current_user)):
    updates = {k:v for k,v in req.dict().items() if v is not None}
    if not updates: return {"message":"Nothing to update"}
    sets = ", ".join(f"{k}=:{k}" for k in updates)
    updates["tid"] = task_id
    await db.execute(text(f"UPDATE tasks SET {sets}, updated_at=NOW() WHERE id=:tid"), updates)
    await db.commit()
    return {"message": "Updated"}

@router.post("/{task_id}/complete")
async def complete_task(task_id: int, db: AsyncSession = Depends(get_tenant_session),
                        user = Depends(get_current_user)):
    emp_id = int(user["sub"])
    await db.execute(text("""
        UPDATE task_assignments SET completed_at=NOW()
        WHERE task_id=:tid AND employee_id=:eid
    """), {"tid":task_id,"eid":emp_id})
    # If all assignees done, mark task complete
    pending = await db.execute(text("""
        SELECT COUNT(*) FROM task_assignments WHERE task_id=:tid AND completed_at IS NULL
    """), {"tid":task_id})
    if pending.scalar() == 0:
        await db.execute(text("UPDATE tasks SET status='completed' WHERE id=:tid"),{"tid":task_id})
    await db.commit()
    return {"message": "Marked complete"}

@router.post("/{task_id}/comments")
async def add_comment(task_id: int, req: CommentRequest,
                      db: AsyncSession = Depends(get_tenant_session),
                      user = Depends(get_current_user)):
    row = await db.execute(text("""
        INSERT INTO task_comments (task_id, user_id, content)
        VALUES (:tid,:uid,:content) RETURNING id, posted_at
    """), {"tid":task_id,"uid":int(user["sub"]),"content":req.content})
    r = row.mappings().first()
    await db.commit()
    return {"id":r["id"],"posted_at":r["posted_at"]}

@router.get("/{task_id}/comments")
async def get_comments(task_id: int, db: AsyncSession = Depends(get_tenant_session),
                       user = Depends(get_current_user)):
    rows = await db.execute(text("""
        SELECT tc.id, tc.content, tc.posted_at, u.full_name as author
        FROM task_comments tc JOIN users u ON u.id=tc.user_id
        WHERE tc.task_id=:tid ORDER BY tc.posted_at
    """), {"tid":task_id})
    return [dict(r) for r in rows.mappings()]
