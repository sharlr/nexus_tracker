// NEXUS RAJAN TRACKER PRO — Client visits (list + full visit record)
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { getVisitFull, reportVisits } from "../../services/api";
import { useEmployeeFilter } from "../../store/directoryStore";
import EmployeeFilterBar from "../../components/EmployeeFilterBar";
import { Badge, Empty, Info, Modal, PageHeader } from "../../components/ui";
import { daysAgoISO, fmtDateTime, fmtDuration, fmtTime, todayISO } from "../../lib/format";
import { DateRange, ExportButtons } from "../reports/ReportKit";

const stars = (n?: number | null) => n ? <span className="text-amber-500">{"★".repeat(n)}<span className="text-gray-300">{"★".repeat(5 - n)}</span></span> : <span className="text-muted">—</span>;

function VisitModal({ id, onClose }: { id: number; onClose: () => void }) {
  const { t } = useTranslation();
  const [v, setV] = useState<any>(null);
  useEffect(() => { getVisitFull(id).then(r => setV(r.data)).catch(() => {}); }, [id]);
  const visit = v?.visit;
  return (
    <Modal wide title={visit ? `${visit.client_name} — ${visit.employee_name}` : t("Loading…")} onClose={onClose}>
      {visit && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <Info label={t("Checked in")}>{fmtDateTime(visit.checked_in_at)}</Info>
            <Info label={t("Checked out")}>{visit.checked_out_at ? fmtTime(visit.checked_out_at) : <Badge tone="blue">{t("In progress")}</Badge>}</Info>
            <Info label={t("Duration")}>{visit.checked_out_at ? fmtDuration((new Date(visit.checked_out_at).getTime() - new Date(visit.checked_in_at).getTime()) / 60000) : "—"}</Info>
            <Info label={t("Rating")}>{stars(visit.rating)}</Info>
            <Info label={t("Check-in position")}>{visit.checkin_lat ? `${Number(visit.checkin_lat).toFixed(5)}, ${Number(visit.checkin_lng).toFixed(5)}` : "—"}</Info>
          </div>
          <Info label={t("Visit notes")}>{visit.notes}</Info>
          <div>
            <div className="mb-1 text-xs font-semibold uppercase text-muted">{t("Materials & services")}</div>
            {v.materials.length ? (
              <table className="w-full text-sm"><tbody>
                {v.materials.map((m: any) => <tr key={m.id} className="border-b border-[#EBEEF0]"><td className="py-1 font-medium">{m.item_name}</td><td className="py-1 text-right text-muted">{m.quantity} {m.unit}</td></tr>)}
              </tbody></table>
            ) : <div className="text-sm text-muted">{t("None recorded.")}</div>}
          </div>
          <div>
            <div className="mb-1 text-xs font-semibold uppercase text-muted">{t("Comments")} ({v.comments.length})</div>
            {v.comments.map((c: any) => (
              <div key={c.id} className="mb-1.5 rounded-md border-l-[3px] border-line bg-canvas px-3 py-1.5 text-sm">
                <div className="text-xs font-semibold">{c.author} <span className="font-normal text-muted">{fmtTime(c.posted_at)}</span></div>{c.content}
              </div>
            ))}
            {!v.comments.length && <div className="text-sm text-muted">{t("No comments yet.")}</div>}
          </div>
          <div>
            <div className="mb-1 text-xs font-semibold uppercase text-muted">{t("Photos")} ({v.photos.length}) &amp; {t("signature")}</div>
            <div className="flex flex-wrap gap-2">
              {v.photos.map((p: any) => (
                <a key={p.id} href={p.file_url} target="_blank" rel="noreferrer" title={p.caption || fmtDateTime(p.captured_at)}>
                  <img src={p.file_url} alt={p.caption || t("Visit photo")} className="h-24 w-24 rounded-md border border-line object-cover" />
                </a>
              ))}
              {visit.signature_url && <img src={visit.signature_url} alt={t("Customer signature")} className="h-24 rounded-md border border-line bg-white object-contain p-1" />}
              {!v.photos.length && !visit.signature_url && <div className="text-sm text-muted">{t("No photos or signature.")}</div>}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function VisitsPage() {
  const { t } = useTranslation();
  const { matches } = useEmployeeFilter();
  const [range, setRange] = useState({ from: daysAgoISO(2), to: todayISO() });
  const [rows, setRows] = useState<any[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => { reportVisits({ date_from: range.from, date_to: range.to }).then(r => setRows(r.data)).catch(() => setRows([])); }, [range]);
  const shown = useMemo(() => rows.filter(r => matches(r.employee_id)), [rows, matches]);
  const inProgress = shown.filter(r => !r.checked_out_at).length;

  return (
    <div className="flex h-full flex-col">
      <PageHeader title={t("Client Visits")} sub={inProgress ? `· ${t("{{n}} in progress", { n: inProgress })}` : undefined}>
        <DateRange from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
        <ExportButtons filename={`visits_${range.from}_${range.to}.csv`} rows={shown} columns={[
          { label: "Checked in", value: r => fmtDateTime(r.checked_in_at) }, { label: "Checked out", value: r => r.checked_out_at ? fmtTime(r.checked_out_at) : t("In progress") },
          { label: "Employee", value: r => r.employee }, { label: "Client", value: r => r.client },
          { label: "Minutes", value: r => Math.round(Number(r.duration_minutes || 0)) }, { label: "Rating", value: r => r.rating ?? "" },
          { label: "Notes", value: r => r.notes }]} />
      </PageHeader>
      <EmployeeFilterBar shown={shown.length} total={rows.length} noun="visits" />
      <div className="flex-1 overflow-auto bg-white">
        <table className="w-full">
          <thead><tr>{["Time", "Employee", "Client", "Duration", "Rating", "Materials", "Comments", "Photos", "Notes"].map(h => <th key={h} className="th">{t(h)}</th>)}</tr></thead>
          <tbody>
            {shown.map(r => (
              <tr key={r.id} className="cursor-pointer hover:bg-canvas" onClick={() => setOpen(r.id)}>
                <td className="td whitespace-nowrap">{fmtDateTime(r.checked_in_at)}</td>
                <td className="td font-semibold">{r.employee}</td>
                <td className="td">{r.client}</td>
                <td className="td">{r.checked_out_at ? fmtDuration(r.duration_minutes) : <Badge tone="blue">{t("In progress")}</Badge>}</td>
                <td className="td">{stars(r.rating)}</td>
                <td className="td text-center">{r.material_count || "—"}</td>
                <td className="td text-center">{r.comment_count || "—"}</td>
                <td className="td text-center">{r.photo_count || "—"}</td>
                <td className="td max-w-xs truncate text-muted">{r.notes || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && <Empty>{t("No visits in this period.")}</Empty>}
      </div>
      {open && <VisitModal id={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
