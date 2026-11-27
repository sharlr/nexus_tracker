// NEXUS RAJAN TRACKER PRO — Per-employee duty calendar
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import { getDutySchedule, bulkUpsertDuty, getEmployees } from "../../services/api";
import { format, startOfMonth, getDay, getDaysInMonth } from "date-fns";
import { PageHeader } from "../../components/ui";
import { fmtDate, fmtMonthYear, weekdayNames } from "../../lib/format";

const DUTY_COLORS: Record<string, string> = {
  standard: "bg-green-100 text-green-800 border-green-200",
  custom:   "bg-blue-100 text-blue-800 border-blue-200",
  half:     "bg-amber-100 text-amber-800 border-amber-200",
  off:      "bg-gray-100 text-gray-500 border-gray-200 italic",
};
const DUTY_LABEL: Record<string, string> = { standard: "Standard", custom: "Custom hours", half: "Half day", off: "Day off" };
const REPEATS: [string, string][] = [["none", "No repeat"], ["weekly", "Every week"], ["biweekly", "Every 2 weeks"], ["monthly", "Same days every month"]];
const DOW_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Monday first; values are JS getDay()
const DAY_MS = 86400000;

interface DutyEntry {
  schedule_date: string; duty_type: string; start_time?: string; end_time?: string;
  break_minutes?: number; grace_after_min?: number; note?: string;
}

/** Which dates a schedule applies to (pure: depends only on the form values). */
function scheduleDates(f: { date_from: string; date_to: string; repeat: string; repeat_until?: string; repeat_days: number[] }): Date[] {
  const from = new Date(f.date_from + "T00:00:00");
  const to = new Date(f.date_to + "T00:00:00");
  const until = f.repeat === "none" ? to : new Date((f.repeat_until || f.date_to) + "T00:00:00");
  const out: Date[] = [];
  for (let cur = new Date(from), i = 0; cur <= until && i < 400; cur.setDate(cur.getDate() + 1), i++) {
    if (!f.repeat_days.includes(cur.getDay())) continue;
    const dayIndex = Math.round((cur.getTime() - from.getTime()) / DAY_MS);
    if (f.repeat === "biweekly" && Math.floor(dayIndex / 7) % 2 === 1) continue;           // every other week
    if (f.repeat === "monthly" && (cur.getDate() < from.getDate() || cur.getDate() > Math.max(to.getDate(), from.getDate()))) continue; // same day range each month
    out.push(new Date(cur));
  }
  return out;
}

export default function DutyCalendarPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const [curDate, setCurDate] = useState(new Date());
  const [schedules, setSchedules] = useState<Record<string, DutyEntry>>({});
  const [employees, setEmployees] = useState<any[]>([]);
  const [selectedEmp, setSelectedEmp] = useState(parseInt(id || "0"));
  const [showPanel, setShowPanel] = useState(false);
  const [panelForm, setPanelForm] = useState<any>({
    duty_type: "standard", start_time: "08:00", end_time: "17:00", break_minutes: 60, grace_after_min: 30, note: "",
    repeat: "none", repeat_until: "", repeat_days: [1, 2, 3, 4, 5], date_from: "", date_to: "",
  });

  const year = curDate.getFullYear();
  const month = curDate.getMonth() + 1;

  const loadSchedule = async () => {
    if (!selectedEmp) return;
    try {
      const res = await getDutySchedule(selectedEmp, year, month);
      const map: Record<string, DutyEntry> = {};
      res.data.forEach((e: DutyEntry) => { map[e.schedule_date] = e; });
      setSchedules(map);
    } catch { /* keep the previous view */ }
  };

  useEffect(() => { getEmployees({ role: "field_employee" }).then(r => setEmployees(r.data)).catch(() => {}); }, []);
  useEffect(() => { void loadSchedule(); }, [selectedEmp, year, month]);

  const daysInMonth = getDaysInMonth(curDate);
  const firstDow = (getDay(startOfMonth(curDate)) + 6) % 7; // Mon=0
  const weekdays = weekdayNames();

  const openPanel = (dateStr: string) => {
    const existing = schedules[dateStr];
    setPanelForm({
      ...panelForm, date_from: dateStr, date_to: dateStr, repeat: "none", repeat_until: "", repeat_days: [1, 2, 3, 4, 5, 6, 0],
      duty_type: existing?.duty_type || "standard",
      start_time: existing?.start_time?.slice(0, 5) || "08:00", end_time: existing?.end_time?.slice(0, 5) || "17:00",
      break_minutes: existing?.break_minutes ?? 60, grace_after_min: existing?.grace_after_min ?? 30, note: existing?.note || "",
    });
    setShowPanel(true);
  };

  const saveSchedule = async () => {
    if (!panelForm.date_from || !panelForm.date_to || panelForm.date_to < panelForm.date_from) return toast.error(t("Check the dates"));
    if (panelForm.repeat !== "none" && !panelForm.repeat_until) return toast.error(t("Choose a “Repeat until” date"));
    const dates = scheduleDates(panelForm);
    if (!dates.length) return toast.error(t("No days match — check the selected weekdays"));
    const entries = dates.map(d => ({
      employee_id: selectedEmp, schedule_date: format(d, "yyyy-MM-dd"), duty_type: panelForm.duty_type,
      start_time: panelForm.duty_type === "off" ? null : panelForm.start_time,
      end_time: panelForm.duty_type === "off" ? null : panelForm.end_time,
      break_minutes: panelForm.break_minutes, grace_after_min: panelForm.grace_after_min, note: panelForm.note || null,
    }));
    try {
      await bulkUpsertDuty({ employee_id: selectedEmp, entries });
      toast.success(t("Schedule saved ({{n}} days)", { n: entries.length }));
      setShowPanel(false);
      loadSchedule();
    } catch { toast.error(t("Save failed")); }
  };

  const monthEntries = (fn: (dt: Date, dow: number) => object | null) => {
    const entries = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month - 1, d);
      const e = fn(dt, dt.getDay());
      if (e) entries.push({ employee_id: selectedEmp, schedule_date: format(dt, "yyyy-MM-dd"), ...e });
    }
    return entries;
  };

  const quickFillMonth = async () => {
    try {
      await bulkUpsertDuty({ employee_id: selectedEmp, entries: monthEntries((_, dow) => ({
        duty_type: (dow === 0 || dow === 6) ? "off" : "standard", start_time: "08:00", end_time: "17:00", break_minutes: 60, grace_after_min: 30,
      })) });
      toast.success(t("Month filled")); loadSchedule();
    } catch { toast.error(t("Save failed")); }
  };

  const markWeekends = async () => {
    try {
      await bulkUpsertDuty({ employee_id: selectedEmp, entries: monthEntries((_, dow) => (dow === 0 || dow === 6) ? { duty_type: "off" } : null) });
      toast.success(t("Weekends marked off")); loadSchedule();
    } catch { toast.error(t("Save failed")); }
  };

  const today = format(new Date(), "yyyy-MM-dd");
  const all = Object.values(schedules);
  const working = all.filter(s => s.duty_type !== "off").length;
  const off = all.filter(s => s.duty_type === "off").length;
  const custom = all.filter(s => s.duty_type === "custom" || s.duty_type === "half").length;
  const hours = all.filter(s => s.duty_type !== "off" && s.start_time && s.end_time).reduce((acc, s) => {
    const [sh, sm] = s.start_time!.split(":").map(Number);
    const [eh, em] = s.end_time!.split(":").map(Number);
    return acc + (eh * 60 + em - sh * 60 - sm) / 60;
  }, 0);
  const set = (k: string, v: unknown) => setPanelForm({ ...panelForm, [k]: v });
  const label = "mb-1 block text-xs font-medium text-muted";

  return (
    <div className="flex h-full flex-col">
      <PageHeader title={t("Duty Calendar")} />
      <div className="flex-1 overflow-auto p-6">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <select aria-label={t("Employee")} value={selectedEmp} onChange={e => setSelectedEmp(+e.target.value)} className="input !w-72">
            <option value={0}>{t("Select employee…")}</option>
            {employees.map(e => <option key={e.id} value={e.id}>{e.full_name} ({e.department || "—"})</option>)}
          </select>
          <button onClick={() => setCurDate(new Date(year, month - 2, 1))} className="btn-outline" aria-label={t("Previous month")}>‹</button>
          <span className="min-w-[150px] text-center text-sm font-medium capitalize">{fmtMonthYear(curDate)}</span>
          <button onClick={() => setCurDate(new Date(year, month, 1))} className="btn-outline" aria-label={t("Next month")}>›</button>
        </div>

        {selectedEmp > 0 && (
          <>
            <div className="mb-4 flex flex-wrap gap-2">
              <button onClick={() => openPanel(format(new Date(year, month - 1, 1), "yyyy-MM-dd"))} className="btn-primary">+ {t("add_duty")}</button>
              <button onClick={quickFillMonth} className="btn-outline">📅 {t("fill_month")}</button>
              <button onClick={markWeekends} className="btn-outline">🌙 {t("mark_weekends_off")}</button>
            </div>
            <div className="mb-4 grid grid-cols-4 gap-3">
              {([[working, t("working_days"), "text-brand"], [Math.round(hours), t("scheduled_hours"), "text-green-600"],
                 [off, t("days_off"), "text-muted"], [custom, t("custom_schedules"), "text-amber-600"]] as const).map(([v, l, c]) => (
                <div key={l} className="card p-3">
                  <div className={`text-2xl font-semibold ${c}`}>{v}</div>
                  <div className="mt-0.5 text-xs text-muted">{l}</div>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="card overflow-hidden">
          <div className="grid grid-cols-7 border-b border-line">
            {weekdays.map((d, i) => (
              <div key={i} className={`py-2 text-center text-xs font-medium capitalize ${i >= 5 ? "text-amber-600" : "text-muted"}`}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {Array.from({ length: firstDow }).map((_, i) => <div key={`e${i}`} className="min-h-[72px] border-b border-r border-[#EBEEF0] bg-gray-50/50" />)}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const d = i + 1;
              const ds = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
              const sch = schedules[ds];
              const isWE = (firstDow + i) % 7 >= 5;
              return (
                <button key={ds} type="button" disabled={selectedEmp === 0} onClick={() => openPanel(ds)}
                  className={`min-h-[72px] border-b border-r border-[#EBEEF0] p-1.5 text-left transition hover:bg-brand-light disabled:cursor-default disabled:hover:bg-transparent
                    ${ds === today ? "ring-2 ring-inset ring-brand" : ""}`}>
                  <div className={`mb-1 text-xs font-medium ${ds === today ? "text-brand" : isWE ? "text-amber-600" : "text-muted"}`}>{d}</div>
                  {sch && (
                    <div className={`rounded border px-1.5 py-0.5 text-xs ${DUTY_COLORS[sch.duty_type] || DUTY_COLORS.standard}`}>
                      {sch.duty_type === "off" ? t("Off") : sch.start_time && sch.end_time ? `${sch.start_time.slice(0, 5)}–${sch.end_time.slice(0, 5)}` : t(DUTY_LABEL[sch.duty_type] || sch.duty_type)}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-4">
          {Object.entries(DUTY_LABEL).map(([k, l]) => (
            <div key={k} className="flex items-center gap-1.5">
              <div className={`h-3 w-3 rounded border ${DUTY_COLORS[k].split(" ").filter(c => c.startsWith("bg-") || c.startsWith("border-")).join(" ")}`} />
              <span className="text-xs text-muted">{t(l)}</span>
            </div>
          ))}
        </div>
      </div>

      {showPanel && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/40 p-4" onMouseDown={() => setShowPanel(false)}>
          <div role="dialog" aria-modal="true" aria-label={t("Schedule")} onMouseDown={e => e.stopPropagation()} className="w-full max-w-md overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-line bg-canvas px-5 py-3">
              <h3 className="font-semibold">{t("Schedule")} — {fmtDate(panelForm.date_from)}</h3>
              <button onClick={() => setShowPanel(false)} className="text-xl text-muted hover:text-ink" aria-label={t("Close")}>×</button>
            </div>
            <div className="max-h-[70vh] space-y-4 overflow-y-auto p-5">
              <div className="grid grid-cols-2 gap-3">
                <div><label className={label} htmlFor="d-from">{t("From date")}</label>
                  <input id="d-from" type="date" value={panelForm.date_from} onChange={e => set("date_from", e.target.value)} className="input" /></div>
                <div><label className={label} htmlFor="d-to">{t("To date")}</label>
                  <input id="d-to" type="date" value={panelForm.date_to} min={panelForm.date_from} onChange={e => set("date_to", e.target.value)} className="input" /></div>
              </div>

              <div>
                <div className={label}>{t("duty_type")}</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {Object.entries(DUTY_LABEL).map(([dt, l]) => (
                    <button key={dt} type="button" onClick={() => set("duty_type", dt)}
                      className={`rounded-lg border py-1.5 text-xs font-medium ${panelForm.duty_type === dt ? "border-brand bg-brand text-white" : "border-line text-muted hover:border-gray-300"}`}>
                      {t(l)}
                    </button>
                  ))}
                </div>
              </div>

              {panelForm.duty_type !== "off" && (
                <div className="grid grid-cols-2 gap-3">
                  <div><label className={label} htmlFor="d-start">{t("start_time")}</label>
                    <input id="d-start" type="time" value={panelForm.start_time} onChange={e => set("start_time", e.target.value)} className="input" /></div>
                  <div><label className={label} htmlFor="d-end">{t("end_time")}</label>
                    <input id="d-end" type="time" value={panelForm.end_time} onChange={e => set("end_time", e.target.value)} className="input" /></div>
                  <div><label className={label} htmlFor="d-break">{t("break_minutes")}</label>
                    <input id="d-break" type="number" value={panelForm.break_minutes} min={0} max={180} onChange={e => set("break_minutes", +e.target.value)} className="input" /></div>
                  <div><label className={label} htmlFor="d-grace">{t("grace_period")}</label>
                    <input id="d-grace" type="number" value={panelForm.grace_after_min} min={0} max={120} onChange={e => set("grace_after_min", +e.target.value)} className="input" /></div>
                </div>
              )}

              <div>
                <div className={label}>{t("Applies to days")}</div>
                <div className="flex gap-1.5">
                  {DOW_ORDER.map((v, i) => {
                    const on = panelForm.repeat_days.includes(v);
                    return (
                      <button key={v} type="button" aria-pressed={on} aria-label={weekdays[i]}
                        onClick={() => set("repeat_days", on ? panelForm.repeat_days.filter((d: number) => d !== v) : [...panelForm.repeat_days, v])}
                        className={`h-9 w-9 rounded-full border text-[11px] font-medium capitalize ${on ? "border-brand bg-brand text-white" : "border-line text-muted"}`}>
                        {weekdays[i].slice(0, 2)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className={label}>{t("Repeat pattern")}</div>
                <div className="flex flex-wrap gap-1.5">
                  {REPEATS.map(([v, l]) => (
                    <button key={v} type="button" onClick={() => set("repeat", v)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-medium ${panelForm.repeat === v ? "border-brand bg-brand-light text-brand-dark" : "border-line text-muted"}`}>
                      {t(l)}
                    </button>
                  ))}
                </div>
              </div>
              {panelForm.repeat !== "none" && (
                <div><label className={label} htmlFor="d-until">{t("repeat_until")}</label>
                  <input id="d-until" type="date" value={panelForm.repeat_until || ""} min={panelForm.date_to} onChange={e => set("repeat_until", e.target.value)} className="input" /></div>
              )}

              <div><label className={label} htmlFor="d-note">{t("Note (optional)")}</label>
                <input id="d-note" type="text" value={panelForm.note} onChange={e => set("note", e.target.value)}
                  placeholder={t("e.g. Night shift, On-call, Ramadan hours…")} className="input" /></div>
            </div>
            <div className="flex gap-2 border-t border-line bg-canvas px-5 py-3">
              <button onClick={() => setShowPanel(false)} className="btn-outline flex-1">{t("cancel")}</button>
              <button onClick={saveSchedule} className="btn-primary flex-1">{t("save")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
