// NEXUS RAJAN TRACKER PRO — Super-admin dashboard
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getDashboard } from "../../services/api";

export default function SADashboard() {
  const [loading, setLoading] = useState(true);
  const [tenants, setTenants] = useState<any[]>([]);
  const [revenue, setRevenue] = useState(0);

  useEffect(() => {
    getDashboard()
      .then((r) => {
        setTenants(r.data.tenants || []);
        setRevenue(r.data.total_revenue || 0);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const active = tenants.filter((t) => t.is_active).length;
  const inactive = tenants.length - active;

  const Stat = ({ val, label, color }: { val: string | number; label: string; color: string }) => (
    <div className="bg-white border border-gray-200 rounded-xl p-5">
      <div className={`text-3xl font-semibold ${color}`}>{val}</div>
      <div className="text-gray-500 text-sm mt-1">{label}</div>
    </div>
  );

  if (loading) {
    return <div className="p-6 text-gray-400 text-sm">Loading dashboard…</div>;
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500 mt-0.5">All tenants · tr.nexusrajan.dj</p>
        </div>
        <Link
          to="/superadmin/tenants"
          className="px-4 py-2 rounded-lg text-sm font-medium text-gray-900"
          style={{ background: "#C9963D" }}
        >
          + New tenant
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Stat val={tenants.length} label="Total tenants" color="text-blue-600" />
        <Stat val={active} label="Active" color="text-green-600" />
        <Stat val={inactive} label="Suspended" color="text-amber-600" />
        <Stat val={`$${Number(revenue).toFixed(2)}`} label="Total revenue" color="text-amber-600" />
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-medium text-gray-900">Recent tenants</h2>
          <Link to="/superadmin/tenants" className="text-xs text-blue-600 hover:underline">
            View all
          </Link>
        </div>
        <div className="divide-y divide-gray-100">
          {tenants.slice(0, 8).map((t) => (
            <Link
              key={t.id}
              to={`/superadmin/tenants/${t.slug}`}
              className="px-5 py-3 flex items-center gap-3 hover:bg-gray-50 transition-colors"
            >
              <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${t.is_active ? "bg-green-500" : "bg-red-400"}`} />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-gray-900 truncate">{t.name}</div>
                <div className="text-xs text-gray-400">{t.slug}.tr.nexusrajan.dj · {t.plan}</div>
              </div>
              <div className="text-xs text-gray-400">{t.max_employees} emp</div>
            </Link>
          ))}
          {tenants.length === 0 && (
            <div className="px-5 py-10 text-center text-gray-400 text-sm">
              No tenants yet. Create your first company workspace.
            </div>
          )}
        </div>
      </div>

      <p className="text-center text-gray-400 text-xs mt-8">© Copyright NEXUS RAJAN 2026 DJIBOUTI</p>
    </div>
  );
}
