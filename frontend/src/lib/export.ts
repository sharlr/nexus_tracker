// CSV download + PDF (browser print) for report pages
const BOM = String.fromCharCode(0xfeff); // lets Excel open UTF-8 CSVs correctly
export type Column<T> = { label: string; value: (row: T) => string | number | null | undefined };

const cell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  // Quote everything; neutralise spreadsheet formula injection from user-entered text.
  const safe = /^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s)) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

export function toCSV<T>(rows: T[], columns: Column<T>[]): string {
  const head = columns.map(c => cell(c.label)).join(",");
  const body = rows.map(r => columns.map(c => cell(c.value(r))).join(","));
  return [head, ...body].join("\r\n");
}

export function downloadCSV<T>(filename: string, rows: T[], columns: Column<T>[]) {
  const blob = new Blob([BOM + toCSV(rows, columns)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}

/** PDF export: the browser's "Save as PDF" print of the page (sidebar/filters hidden via .no-print). */
export const exportPDF = () => window.print();

/** Minimal CSV parser for client import (handles quotes, commas and newlines inside quotes). */
export function parseCSV(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  const src = text.replace(new RegExp("^" + BOM), "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some(f => f.trim())) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some(f => f.trim())) rows.push(row);
  const [header, ...data] = rows;
  if (!header) return [];
  const keys = header.map(h => h.trim().toLowerCase().replace(/\s+/g, "_"));
  return data.map(r => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? "").trim()])));
}
