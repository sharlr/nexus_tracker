// NEXUS RAJAN TRACKER PRO — Billing overview across tenants
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getDashboard } from "../../services/api";

export default function SABillingPage() {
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

  if (loading) return <div className="p-6 text-gray-400 text-sm">Loading…</div>;

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Billing</h1>
        <p className="text-sm text-gray-500 mt-0.5">Revenue across all tenants</p>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl p-5 mb-6">
        <div className="text-3xl font-semibold text-amber-600">${Number(revenue).toFixed(2)}</div>
        <div className="text-sm text-gray-500 mt-1">Total recorded revenue</div>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="font-medium text-gray-900">Tenants</h2>
        </div>
        <div className="divide-y divide-gray-100">
          {tenants.map((t) => (
            <Link
              key={t.id}
              to={`/superadmin/tenants/${t.slug}`}
              className="px-5 py-3 flex items-center justify-between hover:bg-gray-50"
            >
              <div>
                <div className="text-sm font-medium text-gray-900">{t.name}</div>
                <div className="text-xs text-gray-400 capitalize">{t.plan} plan</div>
              </div>
              <span className="text-xs text-blue-600">Manage billing →</span>
            </Link>
          ))}
          {tenants.length === 0 && (
            <div className="px-5 py-10 text-center text-gray-400 text-sm">No tenants yet</div>
          )}
        </div>
      </div>
    </div>
  );
}
