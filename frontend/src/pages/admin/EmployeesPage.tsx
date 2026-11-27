// NEXUS RAJAN TRACKER PRO — Employee management (list + profile, hierarchy, schedule, feature access)
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { getLiveStatus, reportCurrentLocation, reportDaily, updateEmployee } from "../../services/api";
import { useAuthStore } from "../../store/authStore";
import { useEmployeeFilter, useDirectory, type Employee } from "../../store/directoryStore";
import EmployeeFilterBar from "../../components/EmployeeFilterBar";
import EmployeeForm from "../../components/EmployeeForm";
import { Avatar, Badge, Empty, Info, PageHeader, Toggle } from "../../components/ui";
import { empCode, fmtDate, fmtDuration, km, roleLabel, todayISO, errMsg } from "../../lib/format";

const FEATURES: { key: keyof Employee; label: string }[] = [
  { key: "feat_gps", label: "GPS tracking enabled" },
  { key: "feat_visits", label: "Can log client visits" },
  { key: "feat_tasks", label: "Receives task assignments" },
  { key: "feat_geofence", label: "Geofence alerts" },
];

export default function EmployeesPage() {
  const { t } = useTranslation();
  const params = useParams();
  const nav = useNavigate();
  const role = useAuthStore(s => s.role);
  const canEdit = role === "admin" || role === "manager";
  const { employees, matchEmployee, loaded } = useEmployeeFilter();
  const load = useDirectory(s => s.load);
  const [q, setQ] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(params.id ? Number(params.id) : null);
  const [form, setForm] = useState<"add" | "edit" | null>(null);
  const [today, setToday] = useState<Record<number, any>>({});
  const [devices, setDevices] = useState<Record<number, string>>({});
  const [live, setLive] = useState<any>(null);

  useEffect(() => {
    reportDaily(todayISO()).then(r => setToday(Object.fromEntries(r.data.map((x: any) => [x.id, x])))).catch(() => {});
    reportCurrentLocation().then(r => setDevices(Object.fromEntries(r.data.map((x: any) => [x.id, x.phone_model])))).catch(() => {});
  }, []);

  const list = useMemo(() => employees
    .filter(e => e.role !== "admin" || role === "admin")
    .filter(e => matchEmployee(e))
    .filter(e => !q || `${e.full_name} ${e.email} ${empCode(e.id)}`.toLowerCase().includes(q.toLowerCase())),
    [employees, q, matchEmployee, role]);

  useEffect(() => { if (!selectedId && list.length) setSelectedId(list[0].id); }, [list.length]);
  const emp = employees.find(e => e.id === selectedId);
  useEffect(() => {
    setLive(null);
    if (emp) getLiveStatus(emp.id).then(r => setLive(r.data)).catch(() => {});
  }, [emp?.id]);

  const patch = async (data: Partial<Employee>, msg: string) => {
    try { await updateEmployee(emp!.id, data); await load(true); toast.success(t(msg)); }
    catch (e) { toast.error(errMsg(e, "Update failed")); }
  };

  const td = emp ? today[emp.id] : null;
  const duty = live?.duty;

  return (
    <div className="flex h-full flex-col">
      <PageHeader title={t("Employees")}>
        {canEdit && <button className="btn-primary" onClick={() => setForm("add")}>+ {t("Add Employee")}</button>}
      </PageHeader>
      <EmployeeFilterBar shown={list.length} total={employees.length} />

      <div className="flex min-h-0 flex-1">
        <div className="flex w-80 flex-shrink-0 flex-col border-r border-line bg-white">
          <div className="p-3"><input className="input" placeholder={t("Search employees…")} aria-label={t("Search employees…")} value={q} onChange={e => setQ(e.target.value)} /></div>
          <ul className="flex-1 overflow-y-auto">
            {list.map(e => (
              <li key={e.id}>
                <button onClick={() => { setSelectedId(e.id); nav(`/employees/${e.id}`, { replace: true }); }}
                  className={`flex w-full items-center gap-3 border-b border-[#EBEEF0] px-4 py-2.5 text-left hover:bg-canvas ${selectedId === e.id ? "bg-brand-light" : ""}`}>
                  <Avatar id={e.id} name={e.full_name} size={34} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{e.full_name}</div>
                    <div className="truncate text-[11px] text-muted">{empCode(e.id)} · {roleLabel(e.role)}</div>
                  </div>
                  {!e.is_active ? <Badge tone="amber">{t("Inactive")}</Badge>
                    : e.role === "supervisor" ? <Badge tone="blue">{t("Supervisor")}</Badge>
                    : e.role === "field_employee" ? <Badge tone="green">{t("Active")}</Badge>
                    : <Badge tone="purple">{roleLabel(e.role)}</Badge>}
                </button>
              </li>
            ))}
            {loaded && !list.length && <Empty>{t("No employees match.")}</Empty>}
          </ul>
        </div>

        <div className="min-w-0 flex-1 overflow-y-auto">
          {!emp ? <Empty>{t("Select an employee.")}</Empty> : (
            <div>
              <div className="flex items-center gap-3 border-b border-line bg-white px-6 py-4">
                <Avatar id={emp.id} name={emp.full_name} size={44} />
                <div className="flex-1">
                  <div className="text-lg font-semibold">{emp.full_name}</div>
                  <div className="text-xs text-muted">{roleLabel(emp.role)} · {emp.is_active ? t("Active") : t("Inactive")}</div>
                </div>
                <Link to={`/employees/${emp.id}/duty`} className="btn-outline">{t("Duty calendar")}</Link>
                {canEdit && <button className="btn-outline" onClick={() => setForm("edit")}>{t("Edit")}</button>}
                {canEdit && (emp.is_active
                  ? <button className="btn-danger" onClick={() => { if (confirm(t("Deactivate {{name}}? They will no longer be able to sign in.", { name: emp.full_name }))) patch({ is_active: false }, "Employee deactivated"); }}>{t("Deactivate")}</button>
                  : <button className="btn-outline" onClick={() => patch({ is_active: true }, "Employee reactivated")}>{t("Reactivate")}</button>)}
              </div>

              <div className="space-y-4 p-6">
                <div className="flex items-center gap-3 rounded-lg border border-blue-200 bg-brand-light px-4 py-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded bg-white text-brand">👤</span>
                  <div className="flex-1 text-xs">
                    <div className="font-semibold text-brand-dark">{t("Linked to HR Employee")}</div>
                    <div className="text-brand-dark/80">{empCode(emp.id)} · {emp.department || t("No department")} · {t("Joined {{date}}", { date: fmtDate(emp.created_at) })}</div>
                  </div>
                  {emp.role === "field_employee" && <Link to={`/replay?emp=${emp.id}`} className="text-xs font-medium text-brand hover:underline">{t("Route Replay")} →</Link>}
                </div>

                {emp.role === "field_employee" && (
                  <div className="card grid grid-cols-3 divide-x divide-line">
                    <div className="px-4 py-3"><div className="text-[11px] uppercase text-muted">{t("KM today")}</div><div className="text-xl font-semibold">{km(td?.total_km)}</div></div>
                    <div className="px-4 py-3"><div className="text-[11px] uppercase text-muted">{t("Hours today")}</div><div className="text-xl font-semibold">{td?.minutes != null ? fmtDuration(td.minutes) : "—"}</div></div>
                    <div className="px-4 py-3"><div className="text-[11px] uppercase text-muted">{t("Visits today")}</div><div className="text-xl font-semibold">{td?.visits ?? 0}</div></div>
                  </div>
                )}

                <div className="card grid grid-cols-2 gap-x-8 gap-y-3 p-5">
                  <Info label={t("Full name")}>{emp.full_name}</Info>
                  <Info label={t("Email")}>{emp.email}</Info>
                  <Info label={t("Department")}>{emp.department}</Info>
                  <Info label={t("Branch")}>{emp.branch}</Info>
                  <Info label={t("Phone")}>{emp.phone}</Info>
                  <Info label={t("Phone model")}>{devices[emp.id]}</Info>
                  <Info label={t("Territory")}>{emp.territory}</Info>
                  <Info label={t("Designation")}>{emp.designation}</Info>
                  <Info label={t("Gender")}>{emp.gender === "female" ? t("Female") : emp.gender === "male" ? t("Male") : null}</Info>
                </div>

                <div className="card p-5">
                  <div className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">{t("Reporting hierarchy")}</div>
                  <div className="grid grid-cols-2 gap-x-8 gap-y-3">
                    <Info label={t("Reports to (supervisor)")}>{emp.supervisor_id ? <button className="text-brand hover:underline" onClick={() => setSelectedId(emp.supervisor_id!)}>{emp.supervisor_name}</button> : null}</Info>
                    <Info label={t("Manager")}>{emp.manager_name}</Info>
                    <Info label={t("Tracking enabled")}><span className={emp.feat_gps !== false ? "text-green-600" : "text-red-600"}>{emp.feat_gps !== false ? t("Yes") : t("No")}</span></Info>
                    <Info label={t("Shift schedule (today)")}>{duty ? (duty.duty_type === "off" ? t("Day off") : `${String(duty.start_time).slice(0, 5)} – ${String(duty.end_time).slice(0, 5)}`) : t("Not scheduled")}</Info>
                  </div>
                </div>

                {emp.role === "field_employee" && (
                  <div className="card p-5">
                    <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{t("Feature access")}</div>
                    {FEATURES.map(f => (
                      <div key={f.key} className="flex items-center justify-between border-b border-[#EBEEF0] py-2 last:border-0">
                        <span className="text-sm">{t(f.label)}</span>
                        <Toggle label={t(f.label)} checked={emp[f.key] !== false} disabled={!canEdit}
                          onChange={v => patch({ [f.key]: v }, v ? "Feature turned on" : "Feature turned off")} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {form && <EmployeeForm employee={form === "edit" ? emp : undefined} onClose={() => setForm(null)} onSaved={id => setSelectedId(id)} />}
    </div>
  );
}
