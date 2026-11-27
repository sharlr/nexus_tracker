// NEXUS RAJAN TRACKER PRO — Check-in / check-out report
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { reportCheckin } from "../../services/api";
import { useEmployeeFilter } from "../../store/directoryStore";
import EmployeeFilterBar from "../../components/EmployeeFilterBar";
import { Badge, PageHeader } from "../../components/ui";
import { daysAgoISO, fmtDate, fmtDuration, fmtTime, num, todayISO } from "../../lib/format";
import { DataTable, DateRange, ExportButtons, type ReportColumn } from "./ReportKit";

const lateBy = (r: any) => {
  if (!r.duty_start || !r.checked_in_at) return 0;
  const [h, m] = String(r.duty_start).split(":").map(Number);
  const inAt = new Date(r.checked_in_at);
  return Math.round((inAt.getHours() * 60 + inAt.getMinutes()) - (h * 60 + m));
};

export default function CheckinReport() {
  const { t } = useTranslation();
  const { matches } = useEmployeeFilter();
  const [range, setRange] = useState({ from: daysAgoISO(6), to: todayISO() });
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { reportCheckin({ date_from: range.from, date_to: range.to }).then(r => setRows(r.data)).catch(() => setRows([])); }, [range]);
  const shown = useMemo(() => rows.filter(r => matches(r.employee_id)), [rows, matches]);

  const columns: ReportColumn<any>[] = [
    { label: "Date", value: r => fmtDate(r.shift_date) },
    { label: "Employee", value: r => r.full_name, render: r => <b>{r.full_name}</b> },
    { label: "Branch", value: r => r.branch },
    { label: "Duty", value: r => r.duty_start ? `${String(r.duty_start).slice(0, 5)}–${String(r.duty_end).slice(0, 5)}` : "" },
    { label: "Check-in", value: r => fmtTime(r.checked_in_at), render: r => {
      const late = lateBy(r);
      return <>{fmtTime(r.checked_in_at)} {late > 15 && <Badge tone="red">{t("+{{n}}m late", { n: late })}</Badge>}</>;
    } },
    { label: "Check-out", value: r => r.checked_out_at ? fmtTime(r.checked_out_at) : r.is_active ? t("Active") : t("Missing"),
      render: r => r.checked_out_at ? fmtTime(r.checked_out_at) : r.is_active ? <Badge tone="blue">{t("Active")}</Badge> : <Badge tone="red">{t("Missing")}</Badge> },
    { label: "Hours", align: "right", value: r => num(Number(r.total_minutes || 0) / 60, 2), render: r => fmtDuration(r.total_minutes) },
    { label: "KM", align: "right", value: r => num(Number(r.total_km || 0)) },
  ];

  return (
    <>
      <PageHeader title={t("Check-in / Check-out")}>
        <DateRange from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
        <ExportButtons filename={`checkin_${range.from}_${range.to}.csv`} rows={shown} columns={columns} />
      </PageHeader>
      <EmployeeFilterBar shown={shown.length} total={rows.length} noun="shifts" />
      <DataTable rows={shown} rowKey={r => r.id} columns={columns} />
    </>
  );
}
