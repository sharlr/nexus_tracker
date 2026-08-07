// NEXUS RAJAN TRACKER PRO — Tenant list + create form
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { listTenants, createTenant, deleteTenant, updateTenant } from "../../services/api";

const emptyForm = {
  slug: "",
  company_name: "",
  plan: "starter",
  max_employees: 50,
  admin_email: "",
  admin_name: "",
  admin_password: "",
};

export default function SATenantsPage() {
  const [tenants, setTenants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });

  const load = () =>
    listTenants()
      .then((r) => setTenants(r.data || []))
      .catch(() => toast.error("Failed to load tenants"))
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
  }, []);

  const onChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setForm((f) => ({
      ...f,
      [name]:
        name === "max_employees"
          ? Number(value)
          : name === "slug"
            ? value.toLowerCase().replace(/[^a-z0-9-]/g, "")
            : value,
    }));
  };

  const onCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await createTenant(form);
      toast.success(`Tenant created: ${res.data.url}`);
      setForm({ ...emptyForm });
      setShowForm(false);
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || "Failed to create tenant");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (t: any) => {
    try {
      await updateTenant(t.slug, { is_active: !t.is_active });
      toast.success(t.is_active ? "Tenant suspended" : "Tenant activated");
      load();
    } catch {
      toast.error("Update failed");
    }
  };

  const onDelete = async (slug: string) => {
    if (!confirm(`Delete tenant "${slug}" and all its data? This cannot be undone.`)) return;
    try {
      await deleteTenant(slug);
      toast.success("Tenant deleted");
      load();
    } catch {
      toast.error("Delete failed");
    }
  };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Tenants</h1>
          <p className="text-sm text-gray-500 mt-0.5">{tenants.length} workspace(s)</p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="px-4 py-2 rounded-lg text-sm font-medium text-gray-900"
          style={{ background: "#C9963D" }}
        >
          {showForm ? "Cancel" : "+ New tenant"}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={onCreate}
          className="bg-white border border-gray-200 rounded-xl p-5 mb-6 grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Company name</label>
            <input
              name="company_name"
              value={form.company_name}
              onChange={onChange}
              required
              className="w-full h-10 border border-gray-300 rounded-lg px-3 text-sm"
              placeholder="Alpha Corp"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Subdomain slug</label>
            <div className="flex items-center gap-2">
              <input
                name="slug"
                value={form.slug}
                onChange={onChange}
                required
                className="flex-1 h-10 border border-gray-300 rounded-lg px-3 text-sm"
                placeholder="alphacorp"
              />
              <span className="text-xs text-gray-400 whitespace-nowrap">.tr.nexusrajan.dj</span>
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Plan</label>
            <select
              name="plan"
              value={form.plan}
              onChange={onChange}
              className="w-full h-10 border border-gray-300 rounded-lg px-3 text-sm"
            >
              <option value="starter">Starter</option>
              <option value="business">Business</option>
              <option value="enterprise">Enterprise</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Max employees</label>
            <input
              type="number"
              name="max_employees"
              value={form.max_employees}
              onChange={onChange}
              min={1}
              className="w-full h-10 border border-gray-300 rounded-lg px-3 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Admin name</label>
            <input
              name="admin_name"
              value={form.admin_name}
              onChange={onChange}
              required
              className="w-full h-10 border border-gray-300 rounded-lg px-3 text-sm"
              placeholder="John Doe"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1">Admin email</label>
            <input
              type="email"
              name="admin_email"
              value={form.admin_email}
              onChange={onChange}
              required
              className="w-full h-10 border border-gray-300 rounded-lg px-3 text-sm"
              placeholder="admin@company.com"
            />
          </div>
          <div className="md:col-span-2">
            <label className="text-xs font-medium text-gray-600 block mb-1">Admin password</label>
            <input
              type="password"
              name="admin_password"
              value={form.admin_password}
              onChange={onChange}
              required
              minLength={6}
              className="w-full h-10 border border-gray-300 rounded-lg px-3 text-sm"
              placeholder="••••••••"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-5 rounded-lg text-sm font-medium text-white disabled:opacity-60"
              style={{ background: "#0D1F3C" }}
            >
              {saving ? "Provisioning…" : "Create tenant"}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-400 text-sm">Loading…</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100 text-left text-xs text-gray-500">
              <tr>
                <th className="px-5 py-3 font-medium">Company</th>
                <th className="px-5 py-3 font-medium">Plan</th>
                <th className="px-5 py-3 font-medium">Employees</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {tenants.map((t) => (
                <tr key={t.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3">
                    <Link
                      to={`/superadmin/tenants/${t.slug}`}
                      className="font-medium text-gray-900 hover:text-blue-600"
                    >
                      {t.name}
                    </Link>
                    <div className="text-xs text-gray-400">{t.slug}.tr.nexusrajan.dj</div>
                  </td>
                  <td className="px-5 py-3 capitalize text-gray-600">{t.plan}</td>
                  <td className="px-5 py-3 text-gray-600">{t.max_employees}</td>
                  <td className="px-5 py-3">
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        t.is_active ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"
                      }`}
                    >
                      {t.is_active ? "Active" : "Suspended"}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right space-x-2">
                    <button onClick={() => toggleActive(t)} className="text-xs text-amber-700 hover:underline">
                      {t.is_active ? "Suspend" : "Activate"}
                    </button>
                    <button onClick={() => onDelete(t.slug)} className="text-xs text-red-600 hover:underline">
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {tenants.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-gray-400">
                    No tenants yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
