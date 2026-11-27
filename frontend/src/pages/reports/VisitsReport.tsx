// NEXUS RAJAN TRACKER PRO — Visits report (per employee / per customer)
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { reportVisits } from "../../services/api";
import { useEmployeeFilter } from "../../store/directoryStore";
import EmployeeFilterBar from "../../components/EmployeeFilterBar";
import { PageHeader } from "../../components/ui";
import { daysAgoISO, fmtDateTime, fmtDuration, fmtTime, num, todayISO } from "../../lib/format";
import { DataTable, DateRange, ExportButtons, type ReportColumn } from "./ReportKit";

export default function VisitsReport() {
  const { t } = useTranslation();
  const { matches } = useEmployeeFilter();
  const [range, setRange] = useState({ from: daysAgoISO(6), to: todayISO() });
  const [group, setGroup] = useState<"visit" | "employee" | "client">("visit");
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { reportVisits({ date_from: range.from, date_to: range.to }).then(r => setRows(r.data)).catch(() => setRows([])); }, [range]);
  const shown = useMemo(() => rows.filter(r => matches(r.employee_id)), [rows, matches]);

  const grouped = useMemo(() => {
    if (group === "visit") return [];
    const m = new Map<string, any>();
    for (const r of shown) {
      const k = group === "employee" ? r.employee : r.client;
      const g = m.get(k) || { name: k, visits: 0, minutes: 0, rated: 0, ratingSum: 0, materials: 0 };
      g.visits++; g.minutes += Number(r.duration_minutes || 0); g.materials += Number(r.material_count || 0);
      if (r.rating) { g.rated++; g.ratingSum += r.rating; }
      m.set(k, g);
    }
    return [...m.values()].sort((a, b) => b.visits - a.visits);
  }, [shown, group]);

  const visitCols: ReportColumn<any>[] = [
    { label: "Checked in", value: r => fmtDateTime(r.checked_in_at) },
    { label: "Checked out", value: r => r.checked_out_at ? fmtTime(r.checked_out_at) : t("In progress") },
    { label: "Employee", value: r => r.employee, render: r => <b>{r.employee}</b> },
    { label: "Client", value: r => r.client },
    { label: "Duration", align: "right", value: r => Math.round(Number(r.duration_minutes || 0)), render: r => r.duration_minutes ? fmtDuration(r.duration_minutes) : "—" },
    { label: "Rating", value: r => r.rating ?? "", render: r => r.rating ? <span className="text-amber-500">{"★".repeat(r.rating)}<span className="text-gray-300">{"★".repeat(5 - r.rating)}</span></span> : "—" },
    { label: "Comments", align: "right", value: r => r.comment_count },
    { label: "Materials", align: "right", value: r => r.material_count },
    { label: "Notes", value: r => r.notes, render: r => <span className="text-muted">{r.notes || "—"}</span> },
  ];
  const groupCols: ReportColumn<any>[] = [
    { label: group === "employee" ? "Employee" : "Client", value: g => g.name, render: g => <b>{g.name}</b> },
    { label: "Visits", align: "right", value: g => g.visits },
    { label: "Total time", align: "right", value: g => Math.round(g.minutes), render: g => fmtDuration(g.minutes) },
    { label: "Avg visit", align: "right", value: g => Math.round(g.minutes / g.visits), render: g => fmtDuration(g.minutes / g.visits) },
    { label: "Avg rating", align: "right", value: g => g.rated ? num(g.ratingSum / g.rated) : "" },
    { label: "Material lines", align: "right", value: g => g.materials },
  ];

  return (
    <>
      <PageHeader title={t("Visits")}>
        <select aria-label={t("Group by")} className="input !w-44" value={group} onChange={e => setGroup(e.target.value as any)}>
          <option value="visit">{t("Every visit")}</option><option value="employee">{t("Per employee")}</option><option value="client">{t("Per customer")}</option>
        </select>
        <DateRange from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
        {group === "visit"
          ? <ExportButtons filename={`visits_${range.from}_${range.to}.csv`} rows={shown} columns={visitCols} />
          : <ExportButtons filename={`visits_per_${group}_${range.from}_${range.to}.csv`} rows={grouped} columns={groupCols} />}
      </PageHeader>
      <EmployeeFilterBar shown={shown.length} total={rows.length} noun="visits" />
      {group === "visit"
        ? <DataTable rows={shown} rowKey={r => r.id} columns={visitCols} />
        : <DataTable rows={grouped} rowKey={g => g.name} columns={groupCols} />}
    </>
  );
}
