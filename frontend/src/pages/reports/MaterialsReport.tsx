// NEXUS RAJAN TRACKER PRO — Materials delivered report
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { reportMaterials } from "../../services/api";
import { useEmployeeFilter } from "../../store/directoryStore";
import EmployeeFilterBar from "../../components/EmployeeFilterBar";
import { PageHeader } from "../../components/ui";
import { daysAgoISO, fmtDateTime, todayISO } from "../../lib/format";
import { DataTable, DateRange, ExportButtons, type ReportColumn } from "./ReportKit";

export default function MaterialsReport() {
  const { t } = useTranslation();
  const { matches } = useEmployeeFilter();
  const [range, setRange] = useState({ from: daysAgoISO(6), to: todayISO() });
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState(false);
  useEffect(() => { reportMaterials({ date_from: range.from, date_to: range.to }).then(r => setRows(r.data)).catch(() => setRows([])); }, [range]);
  const shown = useMemo(() => rows.filter(r => matches(r.employee_id)), [rows, matches]);
  const totals = useMemo(() => {
    const m = new Map<string, { item: string; unit: string; quantity: number; deliveries: number }>();
    for (const r of shown) {
      const k = `${r.item_name}|${r.unit || ""}`;
      const tot = m.get(k) || { item: r.item_name, unit: r.unit || "", quantity: 0, deliveries: 0 };
      tot.quantity += Number(r.quantity || 0); tot.deliveries++;
      m.set(k, tot);
    }
    return [...m.values()].sort((a, b) => a.item.localeCompare(b.item));
  }, [shown]);

  const cols: ReportColumn<any>[] = [
    { label: "Delivered", value: r => fmtDateTime(r.created_at) },
    { label: "Employee", value: r => r.employee, render: r => <b>{r.employee}</b> },
    { label: "Client", value: r => r.client },
    { label: "Item", value: r => r.item_name },
    { label: "Quantity", align: "right", value: r => r.quantity },
    { label: "Unit", value: r => r.unit },
  ];
  const totalCols: ReportColumn<any>[] = [
    { label: "Item", value: x => x.item, render: x => <b>{x.item}</b> },
    { label: "Total quantity", align: "right", value: x => x.quantity },
    { label: "Unit", value: x => x.unit },
    { label: "Deliveries", align: "right", value: x => x.deliveries },
  ];

  return (
    <>
      <PageHeader title={t("Material Deliveries")}>
        <label className="flex items-center gap-1.5 text-xs text-muted"><input type="checkbox" checked={summary} onChange={e => setSummary(e.target.checked)} />{t("Totals per item")}</label>
        <DateRange from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
        {summary ? <ExportButtons filename={`material_totals_${range.from}_${range.to}.csv`} rows={totals} columns={totalCols} />
          : <ExportButtons filename={`materials_${range.from}_${range.to}.csv`} rows={shown} columns={cols} />}
      </PageHeader>
      <EmployeeFilterBar shown={shown.length} total={rows.length} noun="deliveries" />
      {summary ? <DataTable rows={totals} rowKey={x => `${x.item}|${x.unit}`} columns={totalCols} />
        : <DataTable rows={shown} rowKey={r => r.id} columns={cols} />}
    </>
  );
}
