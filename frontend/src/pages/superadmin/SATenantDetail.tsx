// NEXUS RAJAN TRACKER PRO — Company detail + billing history
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import api, { updateTenant, uploadLogo, addBilling } from "../../services/api";
import { money } from "./money";

const PLAN: Record<string, string> = { starter: "Starter", business: "Business", enterprise: "Enterprise" };
const EVENTS: Record<string, string> = { subscription: "Subscription", upgrade: "Upgrade", addon: "Add-on", refund: "Refund" };

export default function SATenantDetail() {
  const { t } = useTranslation();
  const { slug } = useParams<{ slug: string }>();
  const [loading, setLoading] = useState(true);
  const [tenant, setTenant] = useState<any>(null);
  const [billing, setBilling] = useState<any[]>([]);
  const [billForm, setBillForm] = useState({ event_type: "subscription", amount: "", description: "" });
  const [saving, setSaving] = useState(false);

  const load = () => {
    if (!slug) return;
    setLoading(true);
    api.get(`/superadmin/tenants/${slug}`)
      .then((r) => { setTenant(r.data.tenant); setBilling(r.data.billing || []); })
      .catch(() => toast.error(t("Company not found")))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, [slug]);

  const onLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !slug) return;
    try {
      const res = await uploadLogo(slug, file);
      setTenant((x: any) => ({ ...x, logo_url: res.data.logo_url }));
      toast.success(t("Logo updated"));
    } catch { toast.error(t("Logo upload failed")); }
  };

  const toggleActive = async () => {
    if (!tenant) return;
    try { await updateTenant(tenant.slug, { is_active: !tenant.is_active }); toast.success(t("Status updated")); load(); }
    catch { toast.error(t("Update failed")); }
  };

  const onBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant) return;
    setSaving(true);
    try {
      await addBilling(tenant.id, { event_type: billForm.event_type, amount: Number(billForm.amount), description: billForm.description });
      toast.success(t("Billing recorded"));
      setBillForm({ event_type: "subscription", amount: "", description: "" });
      load();
    } catch { toast.error(t("Could not record billing")); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="p-6 text-gray-400 text-sm">{t("Loading…")}</div>;
  if (!tenant) {
    return (
      <div className="p-6">
        <Link to="/superadmin/tenants" className="text-sm text-blue-600">← {t("Back")}</Link>
        <p className="mt-4 text-gray-500">{t("Company not found")}</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl">
      <Link to="/superadmin/tenants" className="text-sm text-blue-600 hover:underline">← {t("All companies")}</Link>
      <div className="mt-4 bg-white border border-gray-200 rounded-xl p-5 flex items-start gap-4">
        <div className="w-16 h-16 rounded-xl bg-gray-100 border border-gray-200 overflow-hidden flex items-center justify-center flex-shrink-0">
          {tenant.logo_url ? <img src={tenant.logo_url} alt={t("Logo")} className="w-full h-full object-contain" />
            : <span className="text-lg font-semibold text-gray-400">{tenant.name?.slice(0, 2).toUpperCase()}</span>}
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-semibold text-gray-900">{tenant.name}</h1>
          <p className="text-sm text-gray-500">
            https://{tenant.slug}.tr.nexusrajan.com · {t(PLAN[tenant.plan] || tenant.plan)} · {t("{{n}} employees max", { n: tenant.max_employees })}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${tenant.is_active ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"}`}>
              {tenant.is_active ? t("Active") : t("Suspended")}
            </span>
            <button onClick={toggleActive} className="text-xs text-amber-700 hover:underline">{tenant.is_active ? t("Suspend") : t("Activate")}</button>
            <label className="text-xs text-blue-600 hover:underline cursor-pointer">
              {t("Upload logo")}
              <input type="file" accept="image/*" className="hidden" onChange={onLogo} />
            </label>
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={onBill} className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
          <h2 className="font-medium text-gray-900">{t("Add billing event")}</h2>
          <select aria-label={t("Event type")} value={billForm.event_type} onChange={(e) => setBillForm((f) => ({ ...f, event_type: e.target.value }))}
            className="w-full h-10 border border-gray-300 rounded-lg px-3 text-sm">
            {Object.entries(EVENTS).map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
          </select>
          <input type="number" step="0.01" required value={billForm.amount} aria-label={t("Amount")}
            onChange={(e) => setBillForm((f) => ({ ...f, amount: e.target.value }))} placeholder={t("Amount")}
            className="w-full h-10 border border-gray-300 rounded-lg px-3 text-sm" />
          <input required value={billForm.description} aria-label={t("Description")}
            onChange={(e) => setBillForm((f) => ({ ...f, description: e.target.value }))} placeholder={t("Description")}
            className="w-full h-10 border border-gray-300 rounded-lg px-3 text-sm" />
          <button type="submit" disabled={saving} className="h-10 px-4 rounded-lg text-sm font-medium text-white disabled:opacity-60" style={{ background: "#0D1F3C" }}>
            {saving ? t("Saving…") : t("Record")}
          </button>
        </form>

        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100"><h2 className="font-medium text-gray-900">{t("Billing history")}</h2></div>
          <div className="divide-y divide-gray-100 max-h-80 overflow-y-auto">
            {billing.map((b) => (
              <div key={b.id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm text-gray-900">{b.description || t(EVENTS[b.event_type] || b.event_type)}</div>
                  <div className="text-xs text-gray-400">{t(EVENTS[b.event_type] || b.event_type)}</div>
                </div>
                <div className="text-sm font-medium text-gray-900">{money(b.amount)}</div>
              </div>
            ))}
            {billing.length === 0 && <div className="px-5 py-8 text-center text-gray-400 text-sm">{t("No billing events")}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
