// Shared building blocks for report pages: date range, export buttons, data table
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { downloadCSV, exportPDF, type Column } from "../../lib/export";
import { Empty } from "../../components/ui";

export type ReportColumn<T> = Column<T> & { render?: (row: T) => ReactNode; align?: "right" };

export function DateRange({ from, to, onChange }: { from: string; to: string; onChange: (from: string, to: string) => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-1.5 text-xs text-muted">
      <input aria-label={t("From")} type="date" className="input !w-36 !py-1" value={from} max={to} onChange={e => onChange(e.target.value, to)} />
      <span>{t("to")}</span>
      <input aria-label={t("To")} type="date" className="input !w-36 !py-1" value={to} min={from} onChange={e => onChange(from, e.target.value)} />
    </div>
  );
}

export function ExportButtons<T>({ filename, rows, columns }: { filename: string; rows: T[]; columns: Column<T>[] }) {
  const { t } = useTranslation();
  return (
    <>
      <button className="btn-outline" onClick={exportPDF} disabled={!rows.length}>↓ PDF</button>
      <button className="btn-outline" onClick={() => downloadCSV(filename, rows, columns.map(c => ({ ...c, label: t(c.label) })))} disabled={!rows.length}>↓ CSV</button>
    </>
  );
}

export function DataTable<T>({ rows, columns, rowKey, empty = "No data for this period." }: {
  rows: T[]; columns: ReportColumn<T>[]; rowKey: (r: T) => string | number; empty?: string;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex-1 overflow-auto bg-white">
      <table className="w-full">
        <thead className="sticky top-0"><tr>{columns.map(c => <th key={c.label} className={`th ${c.align === "right" ? "!text-right" : ""}`}>{t(c.label)}</th>)}</tr></thead>
        <tbody>
          {rows.map(r => (
            <tr key={rowKey(r)} className="hover:bg-canvas">
              {columns.map(c => <td key={c.label} className={`td ${c.align === "right" ? "text-right tabular-nums" : ""}`}>{c.render ? c.render(r) : c.value(r) ?? "—"}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <Empty>{t(empty)}</Empty>}
    </div>
  );
}
