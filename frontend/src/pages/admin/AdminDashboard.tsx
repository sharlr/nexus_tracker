// NEXUS RAJAN TRACKER PRO — Admin dashboard
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { hrTeamStatus, getAlerts } from "../../services/api";

const StatCard = ({ val, label, color }: { val: number; label: string; color: string }) => (
  <div className="bg-white border border-gray-200 rounded-xl p-5">
    <div className={`text-3xl font-semibold ${color}`}>{val}</div>
    <div className="text-gray-500 text-sm mt-1">{label}</div>
  </div>
);

export default function AdminDashboard() {
  const { t } = useTranslation();
  const [team, setTeam] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);

  useEffect(() => {
    hrTeamStatus().then(r => setTeam(r.data)).catch(() => {});
    getAlerts({ unread_only: true }).then(r => setAlerts(r.data)).catch(() => {});
    const i = setInterval(() => {
      hrTeamStatus().then(r => setTeam(r.data)).catch(() => {});
    }, 30000);
    return () => clearInterval(i);
  }, []);

  const active = team.filter(e => e.shift_active);
  const gpsOff = team.filter(e => e.gps_enabled === false);
  const notCheckedIn = team.filter(e => !e.shift_active && e.duty_type !== "off");

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">{t("dashboard")}</h1>
        <span className="text-xs text-gray-400">Live · updates every 30s</span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard val={team.length} label="Total employees" color="text-blue-600"/>
        <StatCard val={active.length} label="Active shifts" color="text-green-600"/>
        <StatCard val={notCheckedIn.length} label="Not checked in" color="text-amber-600"/>
        <StatCard val={gpsOff.length} label="GPS off alerts" color="text-red-600"/>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Live team status */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h2 className="font-medium text-gray-900">Live team status</h2>
          </div>
          <div className="divide-y divide-gray-100 max-h-80 overflow-y-auto">
            {team.slice(0,10).map(emp => (
              <div key={emp.id} className="px-5 py-3 flex items-center gap-3">
                <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                  emp.shift_active ? "bg-green-500" :
                  emp.gps_enabled === false ? "bg-red-500" : "bg-amber-400"
                }`}/>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-gray-900 truncate">{emp.full_name}</div>
                  <div className="text-xs text-gray-400">
                    {emp.shift_active ? `Active · ${emp.visits_today} visit(s)` :
                     emp.gps_enabled === false ? "GPS off" : "Not checked in"}
                  </div>
                </div>
                {emp.battery_level && (
                  <span className={`text-xs ${emp.battery_level < 20 ? "text-red-500" : "text-gray-400"}`}>
                    🔋 {emp.battery_level}%
                  </span>
                )}
              </div>
            ))}
            {team.length === 0 && <div className="px-5 py-6 text-center text-gray-400 text-sm">No employees found</div>}
          </div>
        </div>

        {/* Unread alerts */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="font-medium text-gray-900">Unread alerts</h2>
            {alerts.length > 0 && <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full">{alerts.length}</span>}
          </div>
          <div className="divide-y divide-gray-100 max-h-80 overflow-y-auto">
            {alerts.slice(0,8).map(a => (
              <div key={a.id} className="px-5 py-3">
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                    a.alert_type === "gps_off" ? "bg-red-100 text-red-600" :
                    a.alert_type === "late_checkin" ? "bg-amber-100 text-amber-700" :
                    "bg-blue-100 text-blue-700"
                  }`}>{a.alert_type.replace("_"," ")}</span>
                  <span className="text-xs text-gray-400">{a.employee_name}</span>
                </div>
                <div className="text-xs text-gray-500 mt-1">{a.message}</div>
              </div>
            ))}
            {alerts.length === 0 && <div className="px-5 py-6 text-center text-gray-400 text-sm">No unread alerts</div>}
          </div>
        </div>
      </div>

      <p className="text-center text-gray-400 text-xs mt-8">© Copyright NEXUS RAJAN 2026 DJIBOUTI</p>
    </div>
  );
}
