// NEXUS RAJAN TRACKER PRO — Super-admin dashboard
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getDashboard } from "../../services/api";
import { money } from "./money";

const PLAN: Record<string, string> = { starter: "Starter", business: "Business", enterprise: "Enterprise" };

const Stat = ({ val, label, color }: { val: string | number; label: string; color: string }) => (
  <div className="bg-white border border-gray-200 rounded-xl p-5">
    <div className={`text-3xl font-semibold ${color}`}>{val}</div>
    <div className="text-gray-500 text-sm mt-1">{label}</div>
  </div>
);

export default function SADashboard() {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [tenants, setTenants] = useState<any[]>([]);
  const [revenue, setRevenue] = useState(0);

  useEffect(() => {
    getDashboard()
      .then((r) => { setTenants(r.data.tenants || []); setRevenue(r.data.total_revenue || 0); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const active = tenants.filter((x) => x.is_active).length;
  if (loading) return <div className="p-6 text-gray-400 text-sm">{t("Loading…")}</div>;

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">{t("Dashboard")}</h1>
          <p className="text-sm text-gray-500 mt-0.5">{t("All companies")} · tr.nexusrajan.com</p>
        </div>
        <Link to="/superadmin/tenants" className="px-4 py-2 rounded-lg text-sm font-medium text-gray-900" style={{ background: "#C9963D" }}>
          + {t("New company")}
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Stat val={tenants.length} label={t("Total companies")} color="text-blue-600" />
        <Stat val={active} label={t("Active")} color="text-green-600" />
        <Stat val={tenants.length - active} label={t("Suspended")} color="text-amber-600" />
        <Stat val={money(revenue)} label={t("Total revenue")} color="text-amber-600" />
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-medium text-gray-900">{t("Recent companies")}</h2>
          <Link to="/superadmin/tenants" className="text-xs text-blue-600 hover:underline">{t("View all")}</Link>
        </div>
        <div className="divide-y divide-gray-100">
          {tenants.slice(0, 8).map((x) => (
            <Link key={x.id} to={`/superadmin/tenants/${x.slug}`} className="px-5 py-3 flex items-center gap-3 hover:bg-gray-50 transition-colors">
              <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${x.is_active ? "bg-green-500" : "bg-red-400"}`} />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-gray-900 truncate">{x.name}</div>
                <div className="text-xs text-gray-400">{x.slug}.tr.nexusrajan.com · {t(PLAN[x.plan] || x.plan)}</div>
              </div>
              <div className="text-xs text-gray-400">{t("{{n}} employees max", { n: x.max_employees })}</div>
            </Link>
          ))}
          {tenants.length === 0 && (
            <div className="px-5 py-10 text-center text-gray-400 text-sm">{t("No companies yet. Create your first company workspace.")}</div>
          )}
        </div>
      </div>
      <p className="text-center text-gray-400 text-xs mt-8">© Copyright NEXUS RAJAN 2026 DJIBOUTI</p>
    </div>
  );
}
