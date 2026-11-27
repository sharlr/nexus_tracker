// NEXUS RAJAN TRACKER PRO — User access & roles
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useState } from "react";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import { updateEmployee } from "../../services/api";
import { useAuthStore } from "../../store/authStore";
import { useDirectory, useEmployeeFilter, type Employee } from "../../store/directoryStore";
import EmployeeForm from "../../components/EmployeeForm";
import EmployeeFilterBar from "../../components/EmployeeFilterBar";
import { Avatar, PageHeader, Toggle } from "../../components/ui";
import { empCode, errMsg, roleLabel } from "../../lib/format";

// Mirrors what the API enforces (core/auth.py roles + team_filter for supervisors).
const ROLE_CARDS = [
  { role: "manager", title: "Manager", color: "#2490EF", perms: [
    ["View all employees", true], ["Live map (all)", true], ["Create tasks", true],
    ["Export reports", true], ["Manage clients", true], ["Manage access", true]] },
  { role: "supervisor", title: "Supervisor", color: "#7B61FF", perms: [
    ["View team only", true], ["Live map (team)", true], ["Create tasks", true],
    ["Export reports", true], ["Manage clients", false], ["Manage access", false]] },
  { role: "field_employee", title: "Field Employee", color: "#28A745", perms: [
    ["Own data only", true], ["GPS check-in", true], ["Log visits", true],
    ["View own tasks", true], ["View own route", true], ["Admin features", false]] },
] as const;

const FEAT_LABEL = { feat_gps: "GPS", feat_tasks: "Tasks", feat_visits: "Visits" } as const;
const ROLE_OPTIONS = ["field_employee", "supervisor", "manager", "hr", "admin"];

export default function UserAccessPage() {
  const { t } = useTranslation();
  const me = useAuthStore(s => s.role);
  const { employees, matchEmployee } = useEmployeeFilter();
  const load = useDirectory(s => s.load);
  const [adding, setAdding] = useState(false);
  const active = employees.filter(e => e.is_active);
  const shown = active.filter(e => matchEmployee(e) || e.role === "manager");
  const supervisors = active.filter(e => ["supervisor", "manager", "admin"].includes(e.role));

  const patch = async (e: Employee, data: Partial<Employee>, msg: string) => {
    if (data.role === "admin" && me !== "admin") return toast.error(t("Only an admin can change admin accounts"));
    try { await updateEmployee(e.id, data); await load(true); toast.success(msg); }
    catch (err) { toast.error(errMsg(err, "Update failed")); }
  };

  return (
    <div className="flex h-full flex-col">
      <PageHeader title={t("User Access & Roles")}>
        <button className="btn-primary" onClick={() => setAdding(true)}>+ {t("Add User")}</button>
      </PageHeader>
      <EmployeeFilterBar shown={shown.length} total={active.length} />
      <div className="flex-1 overflow-auto p-6">
        <div className="mb-5 grid gap-4 md:grid-cols-3">
          {ROLE_CARDS.map(c => (
            <div key={c.role} className="card">
              <div className="flex items-center gap-2.5 border-b border-line px-4 py-3">
                <span className="flex h-7 w-7 items-center justify-center rounded text-sm" style={{ background: `${c.color}1A`, color: c.color }}>★</span>
                <div><div className="text-sm font-semibold">{t(c.title)}</div>
                  <div className="text-[11px] text-muted">{t("{{n}} users", { n: active.filter(e => e.role === c.role).length })}</div></div>
              </div>
              <ul className="px-4 py-2">
                {c.perms.map(([label, ok]) => (
                  <li key={label} className="flex items-center justify-between border-b border-[#EBEEF0] py-1.5 text-[13px] last:border-0">
                    {t(label)}
                    <span className={`h-3.5 w-3.5 rounded-sm ${ok ? "bg-green-500" : "bg-gray-200"}`} aria-label={ok ? t("allowed") : t("not allowed")} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="card overflow-hidden">
          <table className="w-full">
            <thead><tr>{["Employee", "Role", "Supervisor", "GPS", "Tasks", "Visits"].map(h => <th key={h} className="th">{t(h)}</th>)}</tr></thead>
            <tbody>
              {shown.map(e => {
                const field = e.role === "field_employee";
                return (
                  <tr key={e.id}>
                    <td className="td"><div className="flex items-center gap-2.5"><Avatar id={e.id} name={e.full_name} size={30} />
                      <div><div className="font-semibold">{e.full_name}</div><div className="text-[11px] text-muted">{empCode(e.id)}</div></div></div></td>
                    <td className="td">
                      <select aria-label={t("Role of {{name}}", { name: e.full_name })} className="input !w-36 !py-1 text-xs" value={e.role}
                        disabled={e.role === "admin" && me !== "admin"}
                        onChange={ev => patch(e, { role: ev.target.value }, t("{{name}} is now {{role}}", { name: e.full_name, role: roleLabel(ev.target.value) }))}>
                        {ROLE_OPTIONS.map(v => <option key={v} value={v}>{roleLabel(v)}</option>)}
                      </select>
                    </td>
                    <td className="td">
                      <select aria-label={t("Supervisor of {{name}}", { name: e.full_name })} className="input !w-44 !py-1 text-xs" value={e.supervisor_id ?? ""}
                        onChange={ev => patch(e, { supervisor_id: ev.target.value ? Number(ev.target.value) : null }, t("Supervisor updated"))}>
                        <option value="">—</option>
                        {supervisors.filter(s => s.id !== e.id).map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}
                      </select>
                    </td>
                    {(["feat_gps", "feat_tasks", "feat_visits"] as const).map(k => (
                      <td key={k} className="td">
                        <Toggle label={`${t(FEAT_LABEL[k])} — ${e.full_name}`} checked={field && e[k] !== false} disabled={!field}
                          onChange={v => patch(e, { [k]: v }, `${t(FEAT_LABEL[k])} — ${e.full_name}: ${v ? t("on") : t("off")}`)} />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted">{t("GPS, task and visit toggles apply to field employees. Turning GPS off stops the server recording their location; turning visits off blocks starting visits in the app.")}</p>
      </div>
      {adding && <EmployeeForm onClose={() => setAdding(false)} />}
    </div>
  );
}
