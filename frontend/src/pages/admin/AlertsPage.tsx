// NEXUS RAJAN TRACKER PRO — Alerts
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import { getAlerts, markAlertRead, markAllAlertsRead } from "../../services/api";
import { useEmployeeFilter } from "../../store/directoryStore";
import EmployeeFilterBar from "../../components/EmployeeFilterBar";
import { Badge, Empty, PageHeader, type Tone } from "../../components/ui";
import { dayTime, errMsg } from "../../lib/format";
import { alertMessage } from "../../lib/alertText";

const TYPES: Record<string, { label: string; tone: Tone; bar: string }> = {
  gps_off: { label: "GPS off", tone: "red", bar: "#E24C4C" },
  low_battery: { label: "Low battery", tone: "amber", bar: "#F5A623" },
  geofence: { label: "Geofence", tone: "blue", bar: "#2490EF" },
  inactivity: { label: "No activity", tone: "amber", bar: "#F5A623" },
  late_checkin: { label: "Late check-in", tone: "purple", bar: "#7B61FF" },
  early_checkout: { label: "Early check-out", tone: "purple", bar: "#7B61FF" },
  no_checkout: { label: "No check-out", tone: "red", bar: "#E24C4C" },
};

export default function AlertsPage() {
  const { t } = useTranslation();
  const { matches } = useEmployeeFilter();
  const [alerts, setAlerts] = useState<any[]>([]);
  const [type, setType] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);

  const load = () => getAlerts({ alert_type: type || undefined, limit: 500 }).then(r => setAlerts(r.data)).catch(() => {});
  useEffect(() => { load(); const i = setInterval(load, 30000); return () => clearInterval(i); }, [type]);

  const shown = useMemo(() => alerts.filter(a => matches(a.employee_id) && (!unreadOnly || !a.is_read)), [alerts, matches, unreadOnly]);
  const unread = alerts.filter(a => !a.is_read).length;

  const read = async (id: number) => {
    setAlerts(as => as.map(a => a.id === id ? { ...a, is_read: true } : a));
    await markAlertRead(id).catch(e => toast.error(errMsg(e)));
    window.dispatchEvent(new Event("nt:refresh-badges"));
  };
  const readAll = async () => {
    try { await markAllAlertsRead(); toast.success(t("All alerts marked as read")); load(); window.dispatchEvent(new Event("nt:refresh-badges")); }
    catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div className="flex h-full flex-col">
      <PageHeader title={t("Alerts")} sub={`· ${t("{{n}} unread", { n: unread })}`}>
        <label className="flex items-center gap-1.5 text-xs text-muted"><input type="checkbox" checked={unreadOnly} onChange={e => setUnreadOnly(e.target.checked)} />{t("Unread only")}</label>
        <button className="btn-outline" onClick={readAll} disabled={!unread}>{t("Mark all read")}</button>
        <select aria-label={t("Alert type")} className="input !w-44" value={type} onChange={e => setType(e.target.value)}>
          <option value="">{t("All types")}</option>
          {Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{t(v.label)}</option>)}
        </select>
      </PageHeader>
      <EmployeeFilterBar shown={shown.length} total={alerts.length} />

      <div className="flex-1 overflow-auto bg-white">
        <table className="w-full">
          <thead><tr>
            <th className="th w-1 !px-0" aria-label={t("Severity")} />
            {["Type", "Employee", "Message", "Battery", "Time", "Status"].map(h => <th key={h} className="th">{t(h)}</th>)}
          </tr></thead>
          <tbody>
            {shown.map(a => {
              const k = TYPES[a.alert_type] || { label: a.alert_type, tone: "gray" as Tone, bar: "#A0AAB4" };
              return (
                <tr key={a.id} className={a.is_read ? "" : "bg-[#FBFCFD]"}>
                  <td className="border-b border-[#EBEEF0] !p-0" style={{ background: k.bar, width: 3 }} />
                  <td className="td"><Badge tone={k.tone}>{t(k.label)}</Badge></td>
                  <td className="td font-semibold">{a.employee_name}</td>
                  <td className="td text-muted">{alertMessage(a.message)}</td>
                  <td className={`td font-semibold ${a.battery_level == null ? "text-muted" : a.battery_level <= 20 ? "text-red-600" : "text-green-600"}`}>
                    {a.battery_level != null ? `${a.battery_level}%` : "—"}</td>
                  <td className="td whitespace-nowrap text-muted">{dayTime(a.created_at)}</td>
                  <td className="td">
                    {a.is_read ? <Badge tone="green">{t("Read")}</Badge>
                      : <button onClick={() => read(a.id)} title={t("Mark as read")}><Badge tone="red">{t("Unread")}</Badge></button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!shown.length && <Empty>{t("No alerts match.")}</Empty>}
      </div>
    </div>
  );
}
