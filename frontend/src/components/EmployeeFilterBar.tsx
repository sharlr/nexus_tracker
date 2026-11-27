// Unified employee filter bar (name, branch, department, territory) used on every admin page
import { useEmployeeFilter, type EmpFilter } from "../store/directoryStore";
import { useTranslation } from "react-i18next";

const uniq = (xs: (string | undefined | null)[]) => [...new Set(xs.filter(Boolean) as string[])].sort();

export default function EmployeeFilterBar({ shown, total, noun = "" }: { shown?: number; total?: number; noun?: string }) {
  const { t } = useTranslation();
  const { employees, byId, filter, setFilter, clearFilter, active } = useEmployeeFilter();
  const staff = employees.filter(e => e.role === "field_employee" || e.role === "supervisor");
  const chips: { key: keyof EmpFilter; label: string }[] = [];
  if (filter.employeeId) chips.push({ key: "employeeId", label: byId.get(Number(filter.employeeId))?.full_name || t("Employee") });
  if (filter.branch) chips.push({ key: "branch", label: filter.branch });
  if (filter.department) chips.push({ key: "department", label: filter.department });
  if (filter.territory) chips.push({ key: "territory", label: filter.territory });

  const sel = (key: keyof EmpFilter, all: string, opts: { value: string; label: string }[]) => (
    <select aria-label={t(all)} value={filter[key]} onChange={e => setFilter({ [key]: e.target.value })}
      className="input !w-auto min-w-[140px] !py-1 text-[13px]">
      <option value="">{t(all)}</option>
      {opts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );

  return (
    <div className="no-print flex flex-wrap items-center gap-2 border-b border-line bg-white px-6 py-2">
      <span className="text-xs font-semibold text-muted">{t("Filter by:")}</span>
      {sel("employeeId", "All employees", staff.map(e => ({ value: String(e.id), label: e.full_name })))}
      {sel("branch", "All branches", uniq(staff.map(e => e.branch)).map(v => ({ value: v, label: v })))}
      {sel("department", "All departments", uniq(staff.map(e => e.department)).map(v => ({ value: v, label: v })))}
      {sel("territory", "All territories", uniq(staff.map(e => e.territory)).map(v => ({ value: v, label: v })))}
      {chips.map(c => (
        <span key={c.key} className="inline-flex items-center gap-1 rounded border border-blue-200 bg-brand-light px-1.5 py-0.5 text-xs text-brand-dark">
          {c.label}
          <button onClick={() => setFilter({ [c.key]: "" })} aria-label={t("Remove {{name}} filter", { name: c.label })} className="leading-none hover:text-ink">×</button>
        </span>
      ))}
      {active && <button onClick={clearFilter} className="text-xs text-brand hover:underline">{t("Clear all")}</button>}
      {shown != null && total != null && (
        <span className="ml-auto text-xs text-muted">{t("Showing {{shown}} of {{total}}", { shown, total })}{noun ? ` ${t(noun)}` : ""}</span>
      )}
    </div>
  );
}
