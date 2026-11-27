// Task create / edit modal with checklist and comment thread
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import { addChecklistItem, addTaskComment, createTask, deleteChecklistItem, getTask, updateChecklistItem, updateTask } from "../services/api";
import { useAuthStore } from "../store/authStore";
import { Avatar, Badge, Field, Modal } from "./ui";
import { errMsg, fmtDateTime, roleLabel, taskCode } from "../lib/format";

type Opt = { id: number; name: string };

export default function TaskDrawer({ taskId, preset, employees, clients, onClose, onSaved }: {
  taskId?: number; preset?: { assignee?: number }; employees: Opt[]; clients: Opt[]; onClose: () => void; onSaved: () => void;
}) {
  const { t } = useTranslation();
  const role = useAuthStore(s => s.role);
  const canManage = ["admin", "manager", "supervisor"].includes(role || "");
  const [task, setTask] = useState<any>(null);
  const [f, setF] = useState<any>({
    title: "", description: "", priority: "medium", status: "open", client_id: "", due_date: "",
    is_recurring: false, recur_pattern: "weekly", assignee_ids: preset?.assignee ? [preset.assignee] : [],
  });
  const [newItems, setNewItems] = useState<string[]>([]);
  const [item, setItem] = useState("");
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);

  const reload = () => taskId && getTask(taskId).then(r => {
    const t = r.data;
    setTask(t);
    setF({ title: t.title, description: t.description || "", priority: t.priority, status: t.status, client_id: t.client_id ?? "",
           due_date: t.due_date || "", is_recurring: t.is_recurring, recur_pattern: t.recur_pattern || "weekly",
           assignee_ids: t.assignees.map((a: any) => a.id) });
  }).catch(e => toast.error(errMsg(e, "Could not load task")));
  useEffect(() => { reload(); }, [taskId]);

  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const toggleAssignee = (id: number) =>
    setF({ ...f, assignee_ids: f.assignee_ids.includes(id) ? f.assignee_ids.filter((x: number) => x !== id) : [...f.assignee_ids, id] });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const body = { ...f, client_id: f.client_id === "" ? null : Number(f.client_id), due_date: f.due_date || null,
                   recur_pattern: f.is_recurring ? f.recur_pattern : null };
    try {
      if (taskId) await updateTask(taskId, body);
      else await createTask({ ...body, checklist: newItems });
      toast.success(taskId ? t("Task updated") : t("Task created"));
      window.dispatchEvent(new Event("nt:refresh-badges"));
      onSaved();
      onClose();
    } catch (err) { toast.error(errMsg(err, "Could not save task")); }
    finally { setSaving(false); }
  };

  const addItem = async () => {
    const v = item.trim();
    if (!v) return;
    if (taskId) { await addChecklistItem(taskId, v).catch(e => toast.error(errMsg(e))); reload(); onSaved(); }
    else setNewItems([...newItems, v]);
    setItem("");
  };

  const post = async () => {
    if (!comment.trim() || !taskId) return;
    try { await addTaskComment(taskId, comment); setComment(""); reload(); onSaved(); }
    catch (e) { toast.error(errMsg(e, "Could not post comment")); }
  };

  const checklist = taskId ? task?.checklist || [] : newItems.map((x, i) => ({ id: -i - 1, item: x, is_done: false }));
  const done = checklist.filter((c: any) => c.is_done).length;

  return (
    <Modal wide title={taskId ? (task ? `${taskCode(task)} · ${task.title}` : t("Loading…")) : t("New Task")} onClose={onClose}
      footer={canManage || !taskId ? <>
        <button type="button" className="btn-outline" onClick={onClose}>{t("Close")}</button>
        <button className="btn-primary" form="task-form" disabled={saving}>{saving ? t("Saving…") : taskId ? t("Save changes") : t("Create task")}</button>
      </> : undefined}>
      {task?.requested_by_customer && <div className="mb-3"><Badge tone="blue">{t("Requested by customer")} · {task.requested_by_name}</Badge></div>}
      <form id="task-form" onSubmit={save} className="grid grid-cols-2 gap-3">
        <div className="col-span-2"><Field label={t("Title") + " *"}><input className="input" required value={f.title} onChange={set("title")} disabled={!canManage} /></Field></div>
        <div className="col-span-2"><Field label={t("Description")}><textarea className="input" rows={2} value={f.description} onChange={set("description")} disabled={!canManage} /></Field></div>
        <Field label={t("Customer")}><select className="input" value={f.client_id} onChange={set("client_id")} disabled={!canManage}>
          <option value="">{t("Internal (no customer)")}</option>{clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label={t("Due date")}><input className="input" type="date" value={f.due_date} onChange={set("due_date")} disabled={!canManage} /></Field>
        <Field label={t("Priority")}><select className="input" value={f.priority} onChange={set("priority")} disabled={!canManage}>
          <option value="low">{t("Low")}</option><option value="medium">{t("Medium")}</option><option value="high">{t("High")}</option></select></Field>
        {taskId ? <Field label={t("Status")}><select className="input" value={f.status} onChange={set("status")}>
          <option value="open">{t("Open")}</option><option value="in_progress">{t("In Progress")}</option><option value="completed">{t("Completed")}</option><option value="cancelled">{t("Cancelled")}</option></select></Field> : <div />}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={f.is_recurring} onChange={set("is_recurring")} disabled={!canManage} /> {t("Recurring task")} ↻
        </label>
        {f.is_recurring ? <select aria-label={t("Recurrence")} className="input" value={f.recur_pattern} onChange={set("recur_pattern")} disabled={!canManage}>
          <option value="daily">{t("Daily")}</option><option value="weekly">{t("Weekly")}</option><option value="monthly">{t("Monthly")}</option></select> : <div />}
        <div className="col-span-2">
          <div className="mb-1 text-xs font-medium text-muted">{t("Assign to")} ({f.assignee_ids.length})</div>
          <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-md border border-line p-2">
            {employees.map(e => {
              const on = f.assignee_ids.includes(e.id);
              return (
                <button key={e.id} type="button" disabled={!canManage} onClick={() => toggleAssignee(e.id)}
                  className={`inline-flex items-center gap-1 rounded-full border py-0.5 pl-0.5 pr-2 text-xs ${on ? "border-brand bg-brand-light text-brand-dark" : "border-line text-muted"}`}>
                  <Avatar id={e.id} name={e.name} size={18} />{e.name}
                </button>
              );
            })}
          </div>
        </div>
      </form>

      <div className="mt-5">
        <div className="mb-1.5 flex items-center justify-between text-xs font-semibold uppercase text-muted">
          <span>{t("Checklist")}</span><span>{done}/{checklist.length}</span>
        </div>
        {checklist.length > 0 && <div className="mb-2 h-1.5 rounded bg-gray-200"><div className="h-1.5 rounded bg-brand" style={{ width: `${(done / checklist.length) * 100}%` }} /></div>}
        <ul className="space-y-1">
          {checklist.map((c: any) => (
            <li key={c.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={c.is_done} disabled={!taskId} aria-label={c.item}
                onChange={async e => { await updateChecklistItem(c.id, { is_done: e.target.checked }).catch(er => toast.error(errMsg(er))); reload(); onSaved(); }} />
              <span className={`flex-1 ${c.is_done ? "text-muted line-through" : ""}`}>{c.item}</span>
              {canManage && <button type="button" className="text-xs text-muted hover:text-red-600" aria-label={t("Remove {{name}}", { name: c.item })}
                onClick={async () => { if (taskId) { await deleteChecklistItem(c.id); reload(); onSaved(); } else setNewItems(newItems.filter((_, i) => -i - 1 !== c.id)); }}>✕</button>}
            </li>
          ))}
        </ul>
        {canManage && (
          <div className="mt-2 flex gap-2">
            <input className="input" placeholder={t("Add checklist item…")} value={item} onChange={e => setItem(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addItem(); } }} />
            <button type="button" className="btn-outline" onClick={addItem}>{t("Add")}</button>
          </div>
        )}
      </div>

      {taskId && task && (
        <div className="mt-5">
          <div className="mb-1.5 text-xs font-semibold uppercase text-muted">{t("Comments")} ({task.comments.length})</div>
          <div className="space-y-2">
            {task.comments.map((c: any) => (
              <div key={c.id} className={`rounded-md border-l-[3px] px-3 py-1.5 text-sm ${c.author_role === "customer" ? "border-brand bg-brand-light" : "border-line bg-canvas"}`}>
                <div className="text-xs font-semibold">{c.author} <span className="font-normal text-muted">({roleLabel(c.author_role)})</span></div>
                <div>{c.content}</div>
                <div className="text-[11px] text-muted">{fmtDateTime(c.posted_at)}</div>
              </div>
            ))}
            {!task.comments.length && <div className="text-sm text-muted">{t("No comments yet.")}</div>}
          </div>
          <div className="mt-2 flex gap-2">
            <input className="input" placeholder={t("Write a comment…")} value={comment} onChange={e => setComment(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); post(); } }} />
            <button type="button" className="btn-primary" onClick={post}>{t("Send")}</button>
          </div>
        </div>
      )}
    </Modal>
  );
}
