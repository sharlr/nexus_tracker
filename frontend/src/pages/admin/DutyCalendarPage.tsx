// NEXUS RAJAN TRACKER PRO — Per-employee duty calendar
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import { getDutySchedule, upsertDuty, bulkUpsertDuty, deleteDutyDay, getEmployees } from "../../services/api";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getDay, getDaysInMonth } from "date-fns";

const DUTY_COLORS: Record<string, string> = {
  standard: "bg-green-100 text-green-800 border-green-200",
  custom:   "bg-blue-100 text-blue-800 border-blue-200",
  half:     "bg-amber-100 text-amber-800 border-amber-200",
  off:      "bg-gray-100 text-gray-500 border-gray-200 italic",
};

interface DutyEntry {
  schedule_date: string;
  duty_type: string;
  start_time?: string;
  end_time?: string;
  break_minutes?: number;
  grace_after_min?: number;
  note?: string;
}

export default function DutyCalendarPage() {
  const { id } = useParams<{ id: string }>();
  const empId = parseInt(id || "0");
  const { t } = useTranslation();
  const [curDate, setCurDate] = useState(new Date());
  const [schedules, setSchedules] = useState<Record<string, DutyEntry>>({});
  const [employees, setEmployees] = useState<any[]>([]);
  const [selectedEmp, setSelectedEmp] = useState(empId);
  const [showPanel, setShowPanel] = useState(false);
  const [panelDate, setPanelDate] = useState("");
  const [panelForm, setPanelForm] = useState<any>({
    duty_type: "standard", start_time: "08:00", end_time: "17:00",
    break_minutes: 60, grace_after_min: 30, note: "",
    repeat: "none", repeat_days: [1,2,3,4,5],
    date_from: "", date_to: ""
  });

  const year = curDate.getFullYear();
  const month = curDate.getMonth() + 1;

  useEffect(() => {
    getEmployees({ role: "field_employee" }).then(r => setEmployees(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    loadSchedule();
  }, [selectedEmp, year, month]);

  const loadSchedule = async () => {
    if (!selectedEmp) return;
    try {
      const res = await getDutySchedule(selectedEmp, year, month);
      const map: Record<string, DutyEntry> = {};
      res.data.forEach((e: DutyEntry) => { map[e.schedule_date] = e; });
      setSchedules(map);
    } catch {}
  };

  const daysInMonth = getDaysInMonth(curDate);
  const firstDow = (getDay(startOfMonth(curDate)) + 6) % 7; // Mon=0

  const openPanel = (dateStr: string) => {
    const existing = schedules[dateStr];
    setPanelDate(dateStr);
    setPanelForm(existing
      ? { ...panelForm, duty_type: existing.duty_type,
          start_time: existing.start_time || "08:00",
          end_time: existing.end_time || "17:00",
          break_minutes: existing.break_minutes ?? 60,
          grace_after_min: existing.grace_after_min ?? 30,
          note: existing.note || "",
          date_from: dateStr, date_to: dateStr, repeat: "none", repeat_days: [1,2,3,4,5] }
      : { ...panelForm, date_from: dateStr, date_to: dateStr, duty_type: "standard",
          start_time: "08:00", end_time: "17:00", repeat: "none", repeat_days: [1,2,3,4,5] }
    );
    setShowPanel(true);
  };

  const saveSchedule = async () => {
    const entries: any[] = [];
    const from = new Date(panelForm.date_from + "T00:00:00");
    const to = new Date(panelForm.date_to + "T00:00:00");
    const until = panelForm.repeat === "none" ? to : new Date(panelForm.repeat_until + "T00:00:00");
    let cur = new Date(from);
    let iter = 0;
    while (cur <= until && iter < 500) {
      iter++;
      const dow = (cur.getDay() + 6) % 7; // Mon=0
      if (panelForm.repeat_days.includes(cur.getDay())) {
        entries.push({
          employee_id: selectedEmp,
          schedule_date: format(cur, "yyyy-MM-dd"),
          duty_type: panelForm.duty_type,
          start_time: panelForm.duty_type === "off" ? null : panelForm.start_time,
          end_time: panelForm.duty_type === "off" ? null : panelForm.end_time,
          break_minutes: panelForm.break_minutes,
          grace_after_min: panelForm.grace_after_min,
          note: panelForm.note || null
        });
      }
      cur.setDate(cur.getDate() + 1);
    }
    try {
      await bulkUpsertDuty({ employee_id: selectedEmp, entries });
      toast.success("Schedule saved");
      setShowPanel(false);
      loadSchedule();
    } catch { toast.error("Save failed"); }
  };

  const quickFillMonth = async () => {
    const entries = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month - 1, d);
      const dow = dt.getDay();
      const ds = format(dt, "yyyy-MM-dd");
      entries.push({
        employee_id: selectedEmp, schedule_date: ds,
        duty_type: (dow === 0 || dow === 6) ? "off" : "standard",
        start_time: "08:00", end_time: "17:00",
        break_minutes: 60, grace_after_min: 30
      });
    }
    try {
      await bulkUpsertDuty({ employee_id: selectedEmp, entries });
      toast.success("Month filled"); loadSchedule();
    } catch { toast.error("Failed"); }
  };

  const markWeekends = async () => {
    const entries = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month - 1, d);
      const dow = dt.getDay();
      if (dow === 0 || dow === 6)
        entries.push({ employee_id: selectedEmp, schedule_date: format(dt,"yyyy-MM-dd"), duty_type: "off" });
    }
    try {
      await bulkUpsertDuty({ employee_id: selectedEmp, entries });
      toast.success("Weekends marked off"); loadSchedule();
    } catch {}
  };

  const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const today = format(new Date(), "yyyy-MM-dd");

  // Summary
  const working = Object.values(schedules).filter(s => s.duty_type !== "off").length;
  const off = Object.values(schedules).filter(s => s.duty_type === "off").length;
  const custom = Object.values(schedules).filter(s => s.duty_type === "custom" || s.duty_type === "half").length;
  const hours = Object.values(schedules).filter(s => s.duty_type !== "off" && s.start_time && s.end_time)
    .reduce((acc, s) => {
      const [sh,sm] = s.start_time!.split(":").map(Number);
      const [eh,em] = s.end_time!.split(":").map(Number);
      return acc + (eh*60+em-sh*60-sm)/60;
    }, 0);

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-xl font-semibold text-gray-900">Duty Calendar</h1>
      </div>

      {/* Employee selector */}
      <div className="flex items-center gap-3 mb-4">
        <select value={selectedEmp} onChange={e => setSelectedEmp(+e.target.value)}
          className="h-9 border border-gray-300 rounded-lg px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
          <option value={0}>— Select employee —</option>
          {employees.map(e => <option key={e.id} value={e.id}>{e.full_name} ({e.department || "—"})</option>)}
        </select>

        <button onClick={() => setCurDate(new Date(year, month-2, 1))}
          className="h-9 px-3 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">‹</button>
        <span className="text-sm font-medium text-gray-800 min-w-[130px] text-center">
          {MONTHS[month-1]} {year}
        </span>
        <button onClick={() => setCurDate(new Date(year, month, 1))}
          className="h-9 px-3 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">›</button>
      </div>

      {/* Quick actions */}
      {selectedEmp > 0 && (
        <div className="flex flex-wrap gap-2 mb-4">
          <button onClick={() => { setPanelForm({...panelForm, date_from: format(new Date(year,month-1,1),"yyyy-MM-dd"), date_to: format(new Date(year,month-1,1),"yyyy-MM-dd")}); setShowPanel(true); }}
            className="flex items-center gap-1.5 px-3 h-8 bg-blue-600 text-white rounded-lg text-xs font-medium hover:bg-blue-700">
            + {t("add_duty")}
          </button>
          <button onClick={quickFillMonth}
            className="flex items-center gap-1.5 px-3 h-8 border border-gray-300 rounded-lg text-xs text-gray-700 hover:bg-gray-50">
            📅 {t("fill_month")}
          </button>
          <button onClick={markWeekends}
            className="flex items-center gap-1.5 px-3 h-8 border border-gray-300 rounded-lg text-xs text-gray-700 hover:bg-gray-50">
            🌙 {t("mark_weekends_off")}
          </button>
        </div>
      )}

      {/* Summary strip */}
      {selectedEmp > 0 && (
        <div className="grid grid-cols-4 gap-3 mb-4">
          {[
            [working, t("working_days"), "text-blue-600"],
            [Math.round(hours), t("scheduled_hours"), "text-green-600"],
            [off, t("days_off"), "text-gray-500"],
            [custom, t("custom_schedules"), "text-amber-600"]
          ].map(([v,l,c]) => (
            <div key={String(l)} className="bg-white border border-gray-200 rounded-xl p-3">
              <div className={`text-2xl font-semibold ${c}`}>{v}</div>
              <div className="text-gray-500 text-xs mt-0.5">{l}</div>
            </div>
          ))}
        </div>
      )}

      {/* Calendar grid */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="grid grid-cols-7 border-b border-gray-100">
          {["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d => (
            <div key={d} className={`py-2 text-center text-xs font-medium ${d==="Sat"||d==="Sun"?"text-amber-600":"text-gray-500"}`}>{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {Array.from({length: firstDow}).map((_,i) => (
            <div key={`e${i}`} className="min-h-[72px] border-b border-r border-gray-100 bg-gray-50/50"/>
          ))}
          {Array.from({length: daysInMonth}).map((_,i) => {
            const d = i+1;
            const ds = `${year}-${String(month).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
            const sch = schedules[ds];
            const isToday = ds === today;
            const col = (firstDow + i) % 7;
            const isWE = col >= 5;
            return (
              <div key={ds} onClick={() => selectedEmp > 0 && openPanel(ds)}
                className={`min-h-[72px] border-b border-r border-gray-100 p-1.5 cursor-pointer hover:bg-blue-50 transition-all
                  ${isToday ? "ring-2 ring-inset ring-blue-500" : ""}
                  ${selectedEmp === 0 ? "cursor-default" : ""}`}>
                <div className={`text-xs font-medium mb-1 ${isToday?"text-blue-600":isWE?"text-amber-600":"text-gray-500"}`}>{d}</div>
                {sch && (
                  <div className={`text-xs px-1.5 py-0.5 rounded border ${DUTY_COLORS[sch.duty_type] || DUTY_COLORS.standard}`}>
                    {sch.duty_type === "off" ? "Off" :
                     sch.start_time && sch.end_time ? `${sch.start_time}–${sch.end_time}` : sch.duty_type}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Legend */}
      <div className="flex gap-4 mt-3 flex-wrap">
        {[["standard","Standard","bg-green-100 border-green-200"],["custom","Custom","bg-blue-100 border-blue-200"],
          ["half","Half day","bg-amber-100 border-amber-200"],["off","Day off","bg-gray-100 border-gray-200"]
        ].map(([k,label,cls]) => (
          <div key={k} className="flex items-center gap-1.5">
            <div className={`w-3 h-3 rounded border ${cls}`}/>
            <span className="text-xs text-gray-500">{label}</span>
          </div>
        ))}
      </div>

      {/* Schedule panel */}
      {showPanel && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-gray-50">
              <h3 className="font-semibold text-gray-900">Schedule — {panelDate}</h3>
              <button onClick={() => setShowPanel(false)} className="text-gray-400 hover:text-gray-600 text-xl">×</button>
            </div>
            <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
              {/* Date range */}
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs font-medium text-gray-600 block mb-1">From date</label>
                  <input type="date" value={panelForm.date_from}
                    onChange={e => setPanelForm({...panelForm, date_from: e.target.value})}
                    className="w-full h-9 border border-gray-300 rounded-lg px-3 text-sm"/></div>
                <div><label className="text-xs font-medium text-gray-600 block mb-1">To date</label>
                  <input type="date" value={panelForm.date_to}
                    onChange={e => setPanelForm({...panelForm, date_to: e.target.value})}
                    className="w-full h-9 border border-gray-300 rounded-lg px-3 text-sm"/></div>
              </div>

              {/* Duty type */}
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-2">Duty type</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {["standard","custom","half","off"].map(dt => (
                    <button key={dt} onClick={() => setPanelForm({...panelForm, duty_type: dt})}
                      className={`py-1.5 text-xs rounded-lg border font-medium capitalize transition-all
                        ${panelForm.duty_type===dt?"bg-blue-600 text-white border-blue-600":"border-gray-200 text-gray-600 hover:border-gray-300"}`}>
                      {dt === "off" ? "Day off" : dt === "half" ? "Half day" : dt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Hours */}
              {panelForm.duty_type !== "off" && (
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="text-xs font-medium text-gray-600 block mb-1">{t("start_time")}</label>
                    <input type="time" value={panelForm.start_time}
                      onChange={e => setPanelForm({...panelForm, start_time: e.target.value})}
                      className="w-full h-9 border border-gray-300 rounded-lg px-3 text-sm"/></div>
                  <div><label className="text-xs font-medium text-gray-600 block mb-1">{t("end_time")}</label>
                    <input type="time" value={panelForm.end_time}
                      onChange={e => setPanelForm({...panelForm, end_time: e.target.value})}
                      className="w-full h-9 border border-gray-300 rounded-lg px-3 text-sm"/></div>
                  <div><label className="text-xs font-medium text-gray-600 block mb-1">{t("break_minutes")}</label>
                    <input type="number" value={panelForm.break_minutes} min={0} max={180}
                      onChange={e => setPanelForm({...panelForm, break_minutes: +e.target.value})}
                      className="w-full h-9 border border-gray-300 rounded-lg px-3 text-sm"/></div>
                  <div><label className="text-xs font-medium text-gray-600 block mb-1">{t("grace_period")}</label>
                    <input type="number" value={panelForm.grace_after_min} min={0} max={120}
                      onChange={e => setPanelForm({...panelForm, grace_after_min: +e.target.value})}
                      className="w-full h-9 border border-gray-300 rounded-lg px-3 text-sm"/></div>
                </div>
              )}

              {/* Days of week */}
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-2">Applies to days</label>
                <div className="flex gap-1.5">
                  {[["M",1],["T",2],["W",3],["T",4],["F",5],["S",6],["S",0]].map(([l,v]) => (
                    <button key={String(v)} onClick={() => {
                      const days = panelForm.repeat_days.includes(v)
                        ? panelForm.repeat_days.filter((d: number) => d !== v)
                        : [...panelForm.repeat_days, v];
                      setPanelForm({...panelForm, repeat_days: days});
                    }}
                    className={`w-9 h-9 rounded-full text-xs font-medium border transition-all
                      ${panelForm.repeat_days.includes(v)?"bg-blue-600 text-white border-blue-600":"border-gray-200 text-gray-600"}`}>
                      {l}
                    </button>
                  ))}
                </div>
              </div>

              {/* Repeat pattern */}
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-2">Repeat pattern</label>
                <div className="flex flex-wrap gap-1.5">
                  {[["none","No repeat"],["weekly","Every week"],["biweekly","Every 2 weeks"],["monthly","Monthly"]].map(([v,l]) => (
                    <button key={v} onClick={() => setPanelForm({...panelForm, repeat: v})}
                      className={`px-3 py-1.5 text-xs rounded-full border font-medium transition-all
                        ${panelForm.repeat===v?"bg-blue-100 border-blue-500 text-blue-700":"border-gray-200 text-gray-600"}`}>
                      {l}
                    </button>
                  ))}
                </div>
              </div>
              {panelForm.repeat !== "none" && (
                <div><label className="text-xs font-medium text-gray-600 block mb-1">Repeat until</label>
                  <input type="date" value={panelForm.repeat_until || ""}
                    onChange={e => setPanelForm({...panelForm, repeat_until: e.target.value})}
                    className="w-full h-9 border border-gray-300 rounded-lg px-3 text-sm"/></div>
              )}

              {/* Note */}
              <div><label className="text-xs font-medium text-gray-600 block mb-1">Note (optional)</label>
                <input type="text" value={panelForm.note}
                  onChange={e => setPanelForm({...panelForm, note: e.target.value})}
                  placeholder="e.g. Night shift, On-call, Ramadan hours..."
                  className="w-full h-9 border border-gray-300 rounded-lg px-3 text-sm"/></div>
            </div>
            <div className="flex gap-2 px-5 py-4 border-t border-gray-100 bg-gray-50">
              <button onClick={() => setShowPanel(false)}
                className="flex-1 h-9 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-100">{t("cancel")}</button>
              <button onClick={saveSchedule}
                className="flex-1 h-9 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">{t("save")}</button>
            </div>
          </div>
        </div>
      )}

      <p className="text-center text-gray-400 text-xs mt-4">© Copyright NEXUS RAJAN 2026 DJIBOUTI</p>
    </div>
  );
}
