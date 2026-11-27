// NEXUS RAJAN TRACKER PRO — Customer portal: tasks + comment thread, service requests, visit history
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { portalComment, portalMe, portalRequest, portalTask, portalTasks, portalVisits } from "../../services/api";
import { useAuthStore } from "../../store/authStore";
import LanguageSwitch from "../../components/LanguageSwitch";
import { AvatarStack, Badge, Empty, Field, type Tone } from "../../components/ui";
import { errMsg, fmtMonthYear, fmtDate, fmtDateTime, fmtDuration, initials, num, roleLabel, taskCode } from "../../lib/format";

const STATUS: Record<string, [string, Tone]> = { open: ["Open", "amber"], in_progress: ["In Progress", "blue"], completed: ["Completed", "green"] };
const PRIO: Record<string, string> = { high: "text-red-600", medium: "text-amber-600", low: "text-muted" };
const PRIO_LABEL: Record<string, string> = { high: "High priority", medium: "Medium priority", low: "Low priority" };

function TaskDetail({ id, meId, onChange }: { id: number; meId?: number; onChange: () => void }) {
  const { t } = useTranslation();
  const [task, setT] = useState<any>(null);
  const [reply, setReply] = useState("");
  const load = () => portalTask(id).then(r => setT(r.data)).catch(() => {});
  useEffect(() => { setT(null); load(); }, [id]);
  if (!task) return <div className="card p-6 text-sm text-muted">{t("Loading…")}</div>;
  const send = async () => {
    if (!reply.trim()) return;
    try { await portalComment(id, reply); setReply(""); load(); onChange(); } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div className="card flex max-h-[calc(100vh-180px)] flex-col">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 className="font-semibold">{task.title}</h2>
        <Badge tone={STATUS[task.status]?.[1]}>{t(STATUS[task.status]?.[0])}</Badge>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3 text-sm">
        <div><div className="text-[11px] text-muted">{t("Due date")}</div>{task.due_date ? fmtDate(task.due_date) : t("Not set")} · {t(PRIO_LABEL[task.priority])}</div>
        {task.description && <div><div className="text-[11px] text-muted">{t("Details")}</div>{task.description}</div>}
        <div><div className="text-[11px] text-muted">{t("Assigned")}</div>{task.assignees.map((a: any) => a.full_name).join(", ") || t("Not yet assigned")}</div>
        {task.checklist.length > 0 && <div><div className="text-[11px] text-muted">{t("Progress")}</div>{t("{{done}} of {{total}} items done", { done: task.checklist.filter((c: any) => c.is_done).length, total: task.checklist.length })}</div>}
        {task.materials.length > 0 && <div><div className="text-[11px] text-muted">{t("Materials")}</div>{task.materials.map((m: any) => `${m.item_name} × ${num(Number(m.quantity), 0)}${m.unit ? ` ${m.unit}` : ""}`).join(" · ")}</div>}
        <div>
          <div className="mb-1.5 text-[11px] font-semibold uppercase text-muted">{t("Comments")}</div>
          <div className="space-y-2">
            {task.comments.map((c: any) => {
              const mine = meId != null && c.customer_user_id === meId;
              return (
                <div key={c.id} className={`rounded-md border-l-[3px] px-3 py-1.5 ${mine ? "border-brand bg-brand-light" : "border-line bg-canvas"}`}>
                  <div className={`text-xs font-semibold ${mine ? "text-brand-dark" : ""}`}>{mine ? t("You ({{name}})", { name: c.author }) : `${c.author}${c.author_role !== "field_employee" ? ` (${roleLabel(c.author_role)})` : ""}`}</div>
                  <div>{c.content}</div>
                  <div className="text-[11px] text-muted">{fmtDateTime(c.posted_at)}</div>
                </div>
              );
            })}
            {!task.comments.length && <div className="text-muted">{t("No comments yet.")}</div>}
          </div>
        </div>
      </div>
      <div className="flex gap-2 border-t border-line p-3">
        <input className="input" placeholder={t("Reply…")} aria-label={t("Reply…")} value={reply} onChange={e => setReply(e.target.value)} onKeyDown={e => e.key === "Enter" && send()} />
        <button className="btn-primary" onClick={send}>{t("Send")}</button>
      </div>
    </div>
  );
}

export default function PortalPage() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { fullName, logout } = useAuthStore();
  const [tab, setTab] = useState<"tasks" | "request" | "visits">("tasks");
  const [me, setMe] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [visits, setVisits] = useState<any[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const [req, setReq] = useState({ title: "", description: "", priority: "medium", due_date: "" });

  const loadTasks = () => portalTasks().then(r => { setTasks(r.data); setSel(s => s ?? r.data[0]?.id ?? null); }).catch(() => {});
  useEffect(() => { portalMe().then(r => setMe(r.data)).catch(() => {}); loadTasks(); }, []);
  useEffect(() => { if (tab === "visits") portalVisits().then(r => setVisits(r.data)).catch(() => {}); }, [tab]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const r = await portalRequest({ ...req, due_date: req.due_date || null });
      toast.success(t("Request sent — our team will be in touch"));
      setReq({ title: "", description: "", priority: "medium", due_date: "" });
      await loadTasks(); setSel(r.data.task_id); setTab("tasks");
    } catch (err) { toast.error(errMsg(err, "Could not send request")); }
  };

  return (
    <div className="min-h-screen bg-canvas">
      <header className="flex items-center gap-6 bg-brand px-6 py-2.5 text-white">
        <span className="font-semibold">📍 {t("Customer Portal")}</span>
        <nav className="flex gap-1" aria-label={t("Customer Portal")}>
          {([["tasks", "My Tasks"], ["request", "Request Service"], ["visits", "Visit History"]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`rounded px-3 py-1 text-sm ${tab === k ? "bg-white/20 font-medium" : "text-white/80 hover:text-white"}`}>{t(l)}</button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 text-sm">
          <LanguageSwitch dark className="mr-2 w-28" />
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/25 text-xs font-semibold">{initials(fullName)}</span>
          {fullName} · {me?.client_name}
          <button className="ml-2 text-xs text-white/80 hover:text-white" onClick={() => { logout(); nav("/portal/login"); }}>{t("Sign out")}</button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-4 p-6">
        <div className="card flex items-center justify-between px-5 py-3">
          <div><div className="font-semibold">{t("Welcome back, {{name}}", { name: fullName?.split(" ")[0] })}</div>
            <div className="text-xs text-muted">{me?.client_name} · {t("Customer since {{date}}", { date: me ? fmtMonthYear(new Date(me.created_at)) : "" })}</div></div>
          {tab !== "request" && <button className="btn-primary" onClick={() => setTab("request")}>+ {t("Request new service")}</button>}
        </div>

        {tab === "tasks" && (
          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <div className="card self-start overflow-hidden">
              <div className="border-b border-line px-4 py-2.5 text-sm font-semibold">{t("Tasks for your account")}</div>
              {tasks.map(task => (
                <button key={task.id} onClick={() => setSel(task.id)}
                  className={`flex w-full items-start justify-between gap-3 border-b border-[#EBEEF0] px-4 py-3 text-left ${sel === task.id ? "border-l-[3px] border-l-brand bg-brand-light" : "hover:bg-canvas"}`}>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold">{task.title}</div>
                    <div className="text-[11px] text-muted">{taskCode(task)} · {t("Due:")} {task.due_date ? fmtDate(task.due_date) : "—"} · <span className={PRIO[task.priority]}>{t(PRIO_LABEL[task.priority])}</span></div>
                    <div className="mt-1.5"><AvatarStack people={task.assignees} /></div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge tone={STATUS[task.status]?.[1]}>{t(STATUS[task.status]?.[0])}</Badge>
                    {task.comment_count > 0 && <span className="text-[11px] text-brand">● {t("{{n}} comments", { n: task.comment_count })}</span>}
                  </div>
                </button>
              ))}
              {!tasks.length && <Empty>{t("No tasks yet. Use “Request new service” to ask for one.")}</Empty>}
            </div>
            {sel ? <TaskDetail id={sel} meId={me?.id} onChange={loadTasks} /> : <div />}
          </div>
        )}

        {tab === "request" && (
          <form onSubmit={submit} className="card max-w-2xl space-y-3 p-5">
            <h2 className="font-semibold">{t("Request a new service")}</h2>
            <Field label={t("What do you need?") + " *"}><input className="input" required value={req.title} onChange={e => setReq({ ...req, title: e.target.value })} placeholder={t("e.g. Service equipment on Level 2")} /></Field>
            <Field label={t("Details")}><textarea className="input" rows={4} value={req.description} onChange={e => setReq({ ...req, description: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Priority")}><select className="input" value={req.priority} onChange={e => setReq({ ...req, priority: e.target.value })}>
                <option value="low">{t("Low")}</option><option value="medium">{t("Medium")}</option><option value="high">{t("High")}</option></select></Field>
              <Field label={t("Needed by")}><input className="input" type="date" value={req.due_date} onChange={e => setReq({ ...req, due_date: e.target.value })} /></Field>
            </div>
            <div className="flex justify-end gap-2"><button type="button" className="btn-outline" onClick={() => setTab("tasks")}>{t("Cancel")}</button><button className="btn-primary">{t("Send request")}</button></div>
          </form>
        )}

        {tab === "visits" && (
          <div className="card overflow-hidden">
            <table className="w-full">
              <thead><tr>{["Date", "Technician", "Duration", "Rating", "Materials delivered", "Notes"].map(h => <th key={h} className="th">{t(h)}</th>)}</tr></thead>
              <tbody>
                {visits.map(v => (
                  <tr key={v.id}>
                    <td className="td whitespace-nowrap">{fmtDateTime(v.checked_in_at)}</td>
                    <td className="td">{v.employee}</td>
                    <td className="td">{v.checked_out_at ? fmtDuration(v.duration_minutes) : <Badge tone="blue">{t("On site now")}</Badge>}</td>
                    <td className="td">{v.rating ? <span className="text-amber-500">{"★".repeat(v.rating)}</span> : "—"}</td>
                    <td className="td text-xs">{v.materials.map((m: any) => `${m.item_name} × ${num(Number(m.quantity), 0)} ${m.unit || ""}`).join(", ") || "—"}</td>
                    <td className="td text-muted">{v.notes || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!visits.length && <Empty>{t("No visits yet.")}</Empty>}
          </div>
        )}
      </main>
    </div>
  );
}
