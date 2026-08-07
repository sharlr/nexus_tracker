// NEXUS RAJAN TRACKER PRO — Tenant detail + billing history
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import api, { updateTenant, uploadLogo, addBilling } from "../../services/api";

export default function SATenantDetail() {
  const { slug } = useParams<{ slug: string }>();
  const [loading, setLoading] = useState(true);
  const [tenant, setTenant] = useState<any>(null);
  const [billing, setBilling] = useState<any[]>([]);
  const [billForm, setBillForm] = useState({
    event_type: "subscription",
    amount: "",
    description: "",
  });
  const [saving, setSaving] = useState(false);

  const load = () => {
    if (!slug) return;
    setLoading(true);
    api
      .get(`/superadmin/tenants/${slug}`)
      .then((r) => {
        setTenant(r.data.tenant);
        setBilling(r.data.billing || []);
      })
      .catch(() => toast.error("Tenant not found"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [slug]);

  const onLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !slug) return;
    try {
      const res = await uploadLogo(slug, file);
      setTenant((t: any) => ({ ...t, logo_url: res.data.logo_url }));
      toast.success("Logo updated");
    } catch {
      toast.error("Logo upload failed");
    }
  };

  const toggleActive = async () => {
    if (!tenant) return;
    try {
      await updateTenant(tenant.slug, { is_active: !tenant.is_active });
      toast.success("Status updated");
      load();
    } catch {
      toast.error("Update failed");
    }
  };

  const onBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant) return;
    setSaving(true);
    try {
      await addBilling(tenant.id, {
        event_type: billForm.event_type,
        amount: Number(billForm.amount),
        description: billForm.description,
      });
      toast.success("Billing recorded");
      setBillForm({ event_type: "subscription", amount: "", description: "" });
      load();
    } catch {
      toast.error("Billing failed");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-6 text-gray-400 text-sm">Loading…</div>;
  if (!tenant) {
    return (
      <div className="p-6">
        <Link to="/superadmin/tenants" className="text-sm text-blue-600">
          ← Back
        </Link>
        <p className="mt-4 text-gray-500">Tenant not found</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl">
      <Link to="/superadmin/tenants" className="text-sm text-blue-600 hover:underline">
        ← All tenants
      </Link>

      <div className="mt-4 bg-white border border-gray-200 rounded-xl p-5 flex items-start gap-4">
        <div className="w-16 h-16 rounded-xl bg-gray-100 border border-gray-200 overflow-hidden flex items-center justify-center flex-shrink-0">
          {tenant.logo_url ? (
            <img src={tenant.logo_url} alt="logo" className="w-full h-full object-contain" />
          ) : (
            <span className="text-lg font-semibold text-gray-400">{tenant.name?.slice(0, 2).toUpperCase()}</span>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-semibold text-gray-900">{tenant.name}</h1>
          <p className="text-sm text-gray-500">
            https://{tenant.slug}.tr.nexusrajan.dj · {tenant.plan} · max {tenant.max_employees} employees
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <span
              className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                tenant.is_active ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"
              }`}
            >
              {tenant.is_active ? "Active" : "Suspended"}
            </span>
            <button onClick={toggleActive} className="text-xs text-amber-700 hover:underline">
              {tenant.is_active ? "Suspend" : "Activate"}
            </button>
            <label className="text-xs text-blue-600 hover:underline cursor-pointer">
              Upload logo
              <input type="file" accept="image/*" className="hidden" onChange={onLogo} />
            </label>
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={onBill} className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
          <h2 className="font-medium text-gray-900">Add billing event</h2>
          <select
            value={billForm.event_type}
            onChange={(e) => setBillForm((f) => ({ ...f, event_type: e.target.value }))}
            className="w-full h-10 border border-gray-300 rounded-lg px-3 text-sm"
          >
            <option value="subscription">Subscription</option>
            <option value="upgrade">Upgrade</option>
            <option value="addon">Add-on</option>
            <option value="refund">Refund</option>
          </select>
          <input
            type="number"
            step="0.01"
            required
            value={billForm.amount}
            onChange={(e) => setBillForm((f) => ({ ...f, amount: e.target.value }))}
            placeholder="Amount"
            className="w-full h-10 border border-gray-300 rounded-lg px-3 text-sm"
          />
          <input
            required
            value={billForm.description}
            onChange={(e) => setBillForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="Description"
            className="w-full h-10 border border-gray-300 rounded-lg px-3 text-sm"
          />
          <button
            type="submit"
            disabled={saving}
            className="h-10 px-4 rounded-lg text-sm font-medium text-white disabled:opacity-60"
            style={{ background: "#0D1F3C" }}
          >
            {saving ? "Saving…" : "Record"}
          </button>
        </form>

        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h2 className="font-medium text-gray-900">Billing history</h2>
          </div>
          <div className="divide-y divide-gray-100 max-h-80 overflow-y-auto">
            {billing.map((b) => (
              <div key={b.id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm text-gray-900">{b.description || b.event_type}</div>
                  <div className="text-xs text-gray-400 capitalize">{b.event_type}</div>
                </div>
                <div className="text-sm font-medium text-gray-900">${Number(b.amount).toFixed(2)}</div>
              </div>
            ))}
            {billing.length === 0 && (
              <div className="px-5 py-8 text-center text-gray-400 text-sm">No billing events</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
