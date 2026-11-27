// NEXUS RAJAN TRACKER PRO — Task management (Kanban + list)
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import { listClients, listTasks, updateTask } from "../../services/api";
import { useAuthStore } from "../../store/authStore";
import { useEmployeeFilter } from "../../store/directoryStore";
import TaskDrawer from "../../components/TaskDrawer";
import { AvatarStack, Badge, Empty, PageHeader, type Tone } from "../../components/ui";
import { errMsg, fmtDayMonth, fmtDate, taskCode, todayISO } from "../../lib/format";
import i18n from "../../i18n";

const COLUMNS = [
  { status: "open", title: "Open" },
  { status: "in_progress", title: "In Progress" },
  { status: "completed", title: "Completed" },
] as const;
const PRIORITY_TONE: Record<string, Tone> = { high: "red", medium: "amber", low: "green" };

function dueChip(task: any) {
  const t = i18n.t.bind(i18n);
  if (task.status === "completed") return <Badge tone="green">{t("Done {{date}}", { date: fmtDayMonth(task.updated_at) })}</Badge>;
  if (!task.due_date) return null;
  const today = todayISO();
  if (task.due_date === today) return <Badge tone="amber">{t("Due today")}</Badge>;
  if (task.due_date < today) return <Badge tone="red">{t("Overdue {{date}}", { date: fmtDayMonth(task.due_date) })}</Badge>;
  return <Badge tone="amber">{t("Due {{date}}", { date: fmtDayMonth(task.due_date) })}</Badge>;
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export default function TasksPage() {
  const { t: tr } = useTranslation();
  const role = useAuthStore(s => s.role);
  const canManage = ["admin", "manager", "supervisor"].includes(role || "");
  const [params, setParams] = useSearchParams();
  const { employees } = useEmployeeFilter();
  const [tasks, setTasks] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [view, setView] = useState<"board" | "list">("board");
  const [fl, setFl] = useState({ emp: "", client: "", priority: "", type: "" });
  const [open, setOpen] = useState<{ id?: number; assignee?: number } | null>(
    params.get("new") ? { assignee: params.get("emp") ? Number(params.get("emp")) : undefined } : null);
  const [dragId, setDragId] = useState<number | null>(null);

  const load = () => listTasks().then(r => setTasks(r.data)).catch(() => {});
  useEffect(() => { load(); listClients().then(r => setClients(r.data)).catch(() => {}); }, []);

  const shown = useMemo(() => tasks.filter(t =>
    t.status !== "cancelled" &&
    (!fl.emp || t.assignees.some((a: any) => String(a.id) === fl.emp)) &&
    (!fl.client || String(t.client_id) === fl.client || (fl.client === "internal" && !t.client_id)) &&
    (!fl.priority || t.priority === fl.priority) &&
    (!fl.type || (fl.type === "recurring" ? t.is_recurring : fl.type === "customer" ? !!t.requested_by_customer : !t.is_recurring))
  ), [tasks, fl]);

  const move = async (id: number, status: string) => {
    const t = tasks.find(x => x.id === id);
    if (!t || t.status === status) return;
    setTasks(ts => ts.map(x => x.id === id ? { ...x, status, updated_at: new Date().toISOString() } : x));
    try { await updateTask(id, { status }); window.dispatchEvent(new Event("nt:refresh-badges")); }
    catch (e) { toast.error(errMsg(e, "Could not move task")); load(); }
  };

  const closeDrawer = () => { setOpen(null); if (params.get("new")) setParams({}, { replace: true }); };
  const field = employees.filter(e => e.role === "field_employee" && e.is_active && e.feat_tasks !== false);

  const card = (t: any) => (
    <article key={t.id} draggable={canManage} onDragStart={() => setDragId(t.id)} onDragEnd={() => setDragId(null)}
      onClick={() => setOpen({ id: t.id })}
      className={`cursor-pointer rounded-md border border-line bg-white p-3 shadow-sm hover:shadow ${t.requested_by_customer ? "border-l-[3px] border-l-brand" : ""} ${t.status === "completed" ? "opacity-70" : ""} ${dragId === t.id ? "opacity-40" : ""}`}>
      {t.requested_by_customer && <div className="mb-0.5 text-[11px] font-semibold text-brand">{tr("Requested by customer")} ↗</div>}
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-semibold leading-snug">{t.title}</h3>
        {t.is_recurring && <span className="text-brand" title={tr("Recurring task")}>↻</span>}
      </div>
      <div className="mb-1.5 text-xs text-brand">{t.client_name || tr("Internal")}</div>
      <div className="mb-2 flex flex-wrap gap-1">
        {t.is_recurring && t.recur_pattern && <Badge tone="blue">↻ {tr(cap(t.recur_pattern))}</Badge>}
        <Badge tone={PRIORITY_TONE[t.priority]}>{tr(cap(t.priority))}</Badge>
        {dueChip(t)}
      </div>
      {t.checklist_total > 0 && (
        <div className="mb-2">
          <div className="text-[11px] text-muted">{tr("Checklist")} {t.checklist_done}/{t.checklist_total}</div>
          <div className="mt-0.5 h-1 rounded bg-gray-200"><div className="h-1 rounded bg-brand" style={{ width: `${(t.checklist_done / t.checklist_total) * 100}%` }} /></div>
        </div>
      )}
      <AvatarStack people={t.assignees} />
      <div className="mt-2 flex items-center justify-between border-t border-[#EBEEF0] pt-1.5 text-[11px] text-muted">
        <span>{taskCode(t)}</span>
        <span>{t.comment_count > 0 ? `💬 ${t.comment_count}` : ""}</span>
      </div>
    </article>
  );

  const sel = (k: keyof typeof fl, label: string, opts: [string, string][]) => (
    <select aria-label={tr(label)} className="input !w-auto min-w-[140px] !py-1 text-[13px]" value={fl[k]} onChange={e => setFl({ ...fl, [k]: e.target.value })}>
      <option value="">{tr(label)}</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );

  return (
    <div className="flex h-full flex-col">
      <PageHeader title={tr("Tasks")} sub={<Badge tone="blue">{role === "supervisor" ? tr("Supervisor view — your team") : tr("Manager view — all employees")}</Badge>}>
        <button className="btn-outline" onClick={() => setView(view === "board" ? "list" : "board")}>{view === "board" ? tr("List view") : tr("Board view")}</button>
        {canManage && <button className="btn-primary" onClick={() => setOpen({})}>+ {tr("New Task")}</button>}
      </PageHeader>
      <div className="no-print flex flex-wrap items-center gap-2 border-b border-line bg-white px-6 py-2">
        <span className="text-xs font-semibold text-muted">{tr("Filter:")}</span>
        {sel("emp", "All employees", field.map(e => [String(e.id), e.full_name]))}
        {sel("client", "All customers", [["internal", tr("Internal")], ...clients.map(c => [String(c.id), c.name] as [string, string])])}
        {sel("priority", "All priorities", [["high", tr("High")], ["medium", tr("Medium")], ["low", tr("Low")]])}
        {sel("type", "All types", [["recurring", tr("Recurring")], ["one_off", tr("One-off")], ["customer", tr("Customer requested")]])}
        <span className="ml-auto text-xs text-muted">{tr("Showing {{shown}} of {{total}}", { shown: shown.length, total: tasks.filter(t => t.status !== "cancelled").length })}</span>
      </div>

      {view === "board" ? (
        <div className="grid min-h-0 flex-1 grid-cols-3 divide-x divide-line overflow-hidden">
          {COLUMNS.map(col => {
            const items = shown.filter(t => t.status === col.status);
            return (
              <section key={col.status} className="flex min-h-0 flex-col bg-canvas"
                onDragOver={e => canManage && e.preventDefault()} onDrop={() => dragId && move(dragId, col.status)}>
                <div className="flex items-center justify-between border-b border-line bg-white px-4 py-2">
                  <h2 className="text-sm font-semibold">{tr(col.title)}</h2>
                  <span className="rounded-full bg-gray-200 px-2 text-xs font-semibold text-gray-600">{items.length}</span>
                </div>
                <div className="flex-1 space-y-2 overflow-y-auto p-2.5">
                  {items.map(card)}
                  {!items.length && <div className="rounded-md border border-dashed border-line py-6 text-center text-xs text-muted">{canManage ? tr("Drop tasks here") : tr("No tasks")}</div>}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="flex-1 overflow-auto p-6">
          <div className="card overflow-hidden">
            <table className="w-full">
              <thead><tr>{["Task", "Customer", "Assignees", "Priority", "Due", "Status", "Checklist"].map(h => <th key={h} className="th">{tr(h)}</th>)}</tr></thead>
              <tbody>
                {shown.map(t => (
                  <tr key={t.id} className="cursor-pointer hover:bg-canvas" onClick={() => setOpen({ id: t.id })}>
                    <td className="td"><div className="font-medium">{t.title} {t.is_recurring && <span className="text-brand">↻</span>}</div><div className="text-[11px] text-muted">{taskCode(t)}</div></td>
                    <td className="td">{t.client_name || tr("Internal")}</td>
                    <td className="td"><AvatarStack people={t.assignees} /></td>
                    <td className="td"><Badge tone={PRIORITY_TONE[t.priority]}>{tr(cap(t.priority))}</Badge></td>
                    <td className="td">{fmtDate(t.due_date)}</td>
                    <td className="td" onClick={e => e.stopPropagation()}>
                      <select aria-label={tr("Status")} className="input !w-32 !py-0.5 text-xs" value={t.status} onChange={e => move(t.id, e.target.value)}>
                        <option value="open">{tr("Open")}</option><option value="in_progress">{tr("In Progress")}</option><option value="completed">{tr("Completed")}</option><option value="cancelled">{tr("Cancelled")}</option>
                      </select>
                    </td>
                    <td className="td text-xs">{t.checklist_total ? `${t.checklist_done}/${t.checklist_total}` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!shown.length && <Empty>{tr("No tasks match the filter.")}</Empty>}
          </div>
        </div>
      )}

      {open && <TaskDrawer taskId={open.id} preset={{ assignee: open.assignee }} onClose={closeDrawer} onSaved={load}
        employees={field.map(e => ({ id: e.id, name: e.full_name }))} clients={clients.map(c => ({ id: c.id, name: c.name }))} />}
    </div>
  );
}
