// NEXUS RAJAN TRACKER PRO — Admin dashboard
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { hrTeamStatus, getAlerts } from "../../services/api";
import { Avatar, Badge, Empty, PageHeader, type Tone } from "../../components/ui";
import { alertMessage } from "../../lib/alertText";
import { dayTime } from "../../lib/format";

const ALERT: Record<string, [string, Tone]> = {
  gps_off: ["GPS off", "red"], low_battery: ["Low battery", "amber"], geofence: ["Geofence", "blue"],
  inactivity: ["No activity", "amber"], late_checkin: ["Late check-in", "purple"],
  early_checkout: ["Early check-out", "purple"], no_checkout: ["No check-out", "red"],
};

const StatCard = ({ val, label, color }: { val: number; label: string; color: string }) => (
  <div className="card p-5">
    <div className={`text-3xl font-semibold ${color}`}>{val}</div>
    <div className="mt-1 text-sm text-muted">{label}</div>
  </div>
);

export default function AdminDashboard() {
  const { t } = useTranslation();
  const [team, setTeam] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);

  useEffect(() => {
    const load = () => {
      hrTeamStatus().then(r => setTeam(r.data)).catch(() => {});
      getAlerts({ unread_only: true }).then(r => setAlerts(r.data)).catch(() => {});
    };
    load();
    const i = setInterval(load, 30000);
    return () => clearInterval(i);
  }, []);

  const active = team.filter(e => e.shift_active);
  const gpsOff = team.filter(e => e.shift_active && e.gps_enabled === false);
  const notCheckedIn = team.filter(e => !e.shift_active && !e.checked_out_at && e.duty_type !== "off");

  return (
    <div className="flex h-full flex-col">
      <PageHeader title={t("Dashboard")} sub={t("Live · updates every 30 s")} />
      <div className="flex-1 overflow-auto p-6">
        <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard val={team.length} label={t("Field employees")} color="text-brand" />
          <StatCard val={active.length} label={t("On shift now")} color="text-green-600" />
          <StatCard val={notCheckedIn.length} label={t("Not checked in")} color="text-amber-600" />
          <StatCard val={gpsOff.length} label={t("GPS off")} color="text-red-600" />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <h2 className="font-semibold">{t("Live team status")}</h2>
              <Link to="/map" className="text-xs text-brand hover:underline">{t("Live Map")} →</Link>
            </div>
            <div className="max-h-96 divide-y divide-[#EBEEF0] overflow-y-auto">
              {team.map(emp => (
                <div key={emp.id} className="flex items-center gap-3 px-5 py-2.5">
                  <Avatar id={emp.id} name={emp.full_name} size={30} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{emp.full_name}</div>
                    <div className="text-xs text-muted">
                      {emp.shift_active
                        ? (emp.gps_enabled === false ? t("GPS off") : t("Active · {{n}} visit(s)", { n: emp.visits_today }))
                        : emp.checked_out_at ? t("Checked out") : emp.duty_type === "off" ? t("Day off") : t("Not checked in")}
                    </div>
                  </div>
                  <span className={`h-2.5 w-2.5 flex-shrink-0 rounded-full ${emp.shift_active ? (emp.gps_enabled === false ? "bg-red-500" : "bg-green-500") : "bg-gray-300"}`} />
                  {emp.battery_level != null && (
                    <span className={`w-12 text-right text-xs ${emp.battery_level <= 20 ? "font-semibold text-red-600" : "text-muted"}`}>🔋 {emp.battery_level}%</span>
                  )}
                </div>
              ))}
              {team.length === 0 && <Empty>{t("No employees found")}</Empty>}
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <h2 className="font-semibold">{t("Unread alerts")} {alerts.length > 0 && <span className="ml-1 rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-600">{alerts.length}</span>}</h2>
              <Link to="/alerts" className="text-xs text-brand hover:underline">{t("View all")} →</Link>
            </div>
            <div className="max-h-96 divide-y divide-[#EBEEF0] overflow-y-auto">
              {alerts.slice(0, 10).map(a => (
                <div key={a.id} className="px-5 py-2.5">
                  <div className="flex items-center gap-2">
                    <Badge tone={ALERT[a.alert_type]?.[1] || "gray"}>{t(ALERT[a.alert_type]?.[0] || a.alert_type)}</Badge>
                    <span className="text-xs font-medium">{a.employee_name}</span>
                    <span className="ml-auto text-[11px] text-muted">{dayTime(a.created_at)}</span>
                  </div>
                  <div className="mt-1 text-xs text-muted">{alertMessage(a.message)}</div>
                </div>
              ))}
              {alerts.length === 0 && <Empty>{t("No unread alerts")}</Empty>}
            </div>
          </div>
        </div>
        <p className="mt-8 text-center text-xs text-muted">© Copyright NEXUS RAJAN 2026 DJIBOUTI</p>
      </div>
    </div>
  );
}
