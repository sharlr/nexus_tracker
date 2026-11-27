// NEXUS RAJAN TRACKER PRO — Daily report: shift times, hours, KM, visits per employee (payroll export)
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { reportDaily } from "../../services/api";
import { useEmployeeFilter } from "../../store/directoryStore";
import EmployeeFilterBar from "../../components/EmployeeFilterBar";
import { Avatar, Badge, PageHeader, Stat } from "../../components/ui";
import { empCode, fmtDate, fmtDuration, fmtTime, num, todayISO } from "../../lib/format";
import { DataTable, ExportButtons, type ReportColumn } from "./ReportKit";

type Row = { id: number; full_name: string; branch?: string; department?: string; territory?: string; checked_in_at?: string;
  checked_out_at?: string; shift_active?: boolean; total_km?: number; minutes?: number; visits: number; alerts: number; duty_type?: string };

const status = (r: Row): [string, "green" | "blue" | "red" | "gray"] =>
  r.alerts > 0 ? ["Alert", "red"]
  : r.shift_active ? ["Active", "blue"]
  : r.checked_in_at ? ["Completed", "green"]
  : r.duty_type === "off" ? ["Day off", "gray"] : ["Absent", "gray"];

export default function DailyReport() {
  const { t } = useTranslation();
  const { matches } = useEmployeeFilter();
  const [day, setDay] = useState(todayISO());
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => { reportDaily(day).then(r => setRows(r.data)).catch(() => setRows([])); }, [day]);

  const shown = useMemo(() => rows.filter(r => matches(r.id)), [rows, matches]);
  const totals = {
    km: shown.reduce((s, r) => s + Number(r.total_km || 0), 0),
    minutes: shown.reduce((s, r) => s + Number(r.minutes || 0), 0),
    visits: shown.reduce((s, r) => s + Number(r.visits || 0), 0),
  };

  const columns: ReportColumn<Row>[] = [
    { label: "Employee", value: r => r.full_name, render: r => (
      <div className="flex items-center gap-2"><Avatar id={r.id} name={r.full_name} size={28} />
        <div><div className="font-semibold">{r.full_name}</div><div className="text-[11px] text-muted">{empCode(r.id)}</div></div></div>) },
    { label: "Employee ID", value: r => empCode(r.id), render: r => <span className="text-muted">{empCode(r.id)}</span> },
    { label: "Branch", value: r => r.branch },
    { label: "Department", value: r => r.department },
    { label: "Shift Start", value: r => r.checked_in_at ? fmtTime(r.checked_in_at) : "" },
    { label: "Shift End", value: r => r.checked_out_at ? fmtTime(r.checked_out_at) : r.shift_active ? t("Active") : "" },
    { label: "Hours", align: "right", value: r => r.minutes ? num(Number(r.minutes) / 60) : "", render: r => <b>{r.minutes ? `${num(Number(r.minutes) / 60)} h` : "—"}</b> },
    { label: "KM", align: "right", value: r => num(Number(r.total_km || 0)), render: r => <b>{num(Number(r.total_km || 0))}</b> },
    { label: "Visits", align: "right", value: r => r.visits },
    { label: "Status", value: r => t(status(r)[0]), render: r => <Badge tone={status(r)[1]}>{t(status(r)[0])}</Badge> },
  ];

  return (
    <>
      <PageHeader title={`${t("Daily Report")} — ${fmtDate(day)}`}>
        <input aria-label={t("Report date")} type="date" className="input !w-40" value={day} max={todayISO()} onChange={e => setDay(e.target.value || todayISO())} />
        <ExportButtons filename={`daily_report_${day}.csv`} rows={shown} columns={columns} />
      </PageHeader>
      <EmployeeFilterBar shown={shown.length} total={rows.length} />
      <div className="grid grid-cols-4 divide-x divide-line border-b border-line bg-white text-center">
        <Stat label={t("Employees shown")} value={shown.length} />
        <Stat label={t("Total distance")} value={`${num(totals.km)} km`} />
        <Stat label={t("Total hours")} value={fmtDuration(totals.minutes)} />
        <Stat label={t("Client visits")} value={totals.visits} />
      </div>
      <DataTable rows={shown} rowKey={r => r.id} columns={columns.filter(c => c.label !== "Employee ID")} />
    </>
  );
}
