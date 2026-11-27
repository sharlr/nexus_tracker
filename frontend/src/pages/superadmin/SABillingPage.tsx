// NEXUS RAJAN TRACKER PRO — Billing overview across companies
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getDashboard } from "../../services/api";
import { money } from "./money";

const PLAN: Record<string, string> = { starter: "Starter", business: "Business", enterprise: "Enterprise" };

export default function SABillingPage() {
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

  if (loading) return <div className="p-6 text-gray-400 text-sm">{t("Loading…")}</div>;

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-gray-900">{t("Billing")}</h1>
        <p className="text-sm text-gray-500 mt-0.5">{t("Revenue across all companies")}</p>
      </div>
      <div className="bg-white border border-gray-200 rounded-xl p-5 mb-6">
        <div className="text-3xl font-semibold text-amber-600">{money(revenue)}</div>
        <div className="text-sm text-gray-500 mt-1">{t("Total recorded revenue")}</div>
      </div>
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100"><h2 className="font-medium text-gray-900">{t("Companies")}</h2></div>
        <div className="divide-y divide-gray-100">
          {tenants.map((x) => (
            <Link key={x.id} to={`/superadmin/tenants/${x.slug}`} className="px-5 py-3 flex items-center justify-between hover:bg-gray-50">
              <div>
                <div className="text-sm font-medium text-gray-900">{x.name}</div>
                <div className="text-xs text-gray-400">{t("Plan")}: {t(PLAN[x.plan] || x.plan)}</div>
              </div>
              <span className="text-xs text-blue-600">{t("Manage billing")} →</span>
            </Link>
          ))}
          {tenants.length === 0 && <div className="px-5 py-10 text-center text-gray-400 text-sm">{t("No companies yet")}</div>}
        </div>
      </div>
    </div>
  );
}
