// NEXUS RAJAN TRACKER PRO — Company (tenant) list + create form
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import { listTenants, createTenant, deleteTenant, updateTenant } from "../../services/api";
import { errMsg } from "../../lib/format";

const PLAN: Record<string, string> = { starter: "Starter", business: "Business", enterprise: "Enterprise" };
const emptyForm = { slug: "", company_name: "", plan: "starter", max_employees: 50, admin_email: "", admin_name: "", admin_password: "" };
const input = "w-full h-10 border border-gray-300 rounded-lg px-3 text-sm";

export default function SATenantsPage() {
  const { t } = useTranslation();
  const [tenants, setTenants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });

  const load = () =>
    listTenants().then((r) => setTenants(r.data || []))
      .catch(() => toast.error(t("Could not load companies")))
      .finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const onChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: name === "max_employees" ? Number(value) : name === "slug" ? value.toLowerCase().replace(/[^a-z0-9-]/g, "") : value }));
  };

  const onCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await createTenant(form);
      toast.success(t("Company created: {{url}}", { url: res.data.url }));
      setForm({ ...emptyForm }); setShowForm(false); load();
    } catch (err) { toast.error(errMsg(err, "Could not create company")); }
    finally { setSaving(false); }
  };

  const toggleActive = async (x: any) => {
    try {
      await updateTenant(x.slug, { is_active: !x.is_active });
      toast.success(x.is_active ? t("Company suspended") : t("Company activated"));
      load();
    } catch { toast.error(t("Update failed")); }
  };

  const onDelete = async (slug: string) => {
    if (!confirm(t("Delete company \"{{slug}}\" and all its data? This cannot be undone.", { slug }))) return;
    try { await deleteTenant(slug); toast.success(t("Company deleted")); load(); }
    catch { toast.error(t("Delete failed")); }
  };

  const field = (name: keyof typeof emptyForm, label: string, extra: Record<string, unknown> = {}) => (
    <div>
      <label className="text-xs font-medium text-gray-600 block mb-1" htmlFor={`f-${name}`}>{label}</label>
      <input id={`f-${name}`} name={name} value={form[name]} onChange={onChange} className={input} {...extra} />
    </div>
  );

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">{t("Companies")}</h1>
          <p className="text-sm text-gray-500 mt-0.5">{t("{{n}} workspace(s)", { n: tenants.length })}</p>
        </div>
        <button onClick={() => setShowForm((v) => !v)} className="px-4 py-2 rounded-lg text-sm font-medium text-gray-900" style={{ background: "#C9963D" }}>
          {showForm ? t("Cancel") : `+ ${t("New company")}`}
        </button>
      </div>

      {showForm && (
        <form onSubmit={onCreate} className="bg-white border border-gray-200 rounded-xl p-5 mb-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          {field("company_name", t("Company name"), { required: true, placeholder: "Alpha Corp" })}
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1" htmlFor="f-slug">{t("Subdomain")}</label>
            <div className="flex items-center gap-2">
              <input id="f-slug" name="slug" value={form.slug} onChange={onChange} required className="flex-1 h-10 border border-gray-300 rounded-lg px-3 text-sm" placeholder="alphacorp" />
              <span className="text-xs text-gray-400 whitespace-nowrap">.tr.nexusrajan.com</span>
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 block mb-1" htmlFor="f-plan">{t("Plan")}</label>
            <select id="f-plan" name="plan" value={form.plan} onChange={onChange} className={input}>
              {Object.entries(PLAN).map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
            </select>
          </div>
          {field("max_employees", t("Max employees"), { type: "number", min: 1 })}
          {field("admin_name", t("Admin name"), { required: true, placeholder: "John Doe" })}
          {field("admin_email", t("Admin email"), { required: true, type: "email", placeholder: "admin@company.com" })}
          <div className="md:col-span-2">{field("admin_password", t("Admin password"), { required: true, type: "password", minLength: 6, autoComplete: "new-password" })}</div>
          <div className="md:col-span-2">
            <button type="submit" disabled={saving} className="h-10 px-5 rounded-lg text-sm font-medium text-white disabled:opacity-60" style={{ background: "#0D1F3C" }}>
              {saving ? t("Provisioning…") : t("Create company")}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        {loading ? <div className="p-8 text-center text-gray-400 text-sm">{t("Loading…")}</div> : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100 text-left text-xs text-gray-500">
              <tr>
                <th className="px-5 py-3 font-medium">{t("Company")}</th>
                <th className="px-5 py-3 font-medium">{t("Plan")}</th>
                <th className="px-5 py-3 font-medium">{t("Employees")}</th>
                <th className="px-5 py-3 font-medium">{t("Status")}</th>
                <th className="px-5 py-3 font-medium text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {tenants.map((x) => (
                <tr key={x.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3">
                    <Link to={`/superadmin/tenants/${x.slug}`} className="font-medium text-gray-900 hover:text-blue-600">{x.name}</Link>
                    <div className="text-xs text-gray-400">{x.slug}.tr.nexusrajan.com</div>
                  </td>
                  <td className="px-5 py-3 text-gray-600">{t(PLAN[x.plan] || x.plan)}</td>
                  <td className="px-5 py-3 text-gray-600">{x.max_employees}</td>
                  <td className="px-5 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${x.is_active ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"}`}>
                      {x.is_active ? t("Active") : t("Suspended")}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right space-x-2">
                    <button onClick={() => toggleActive(x)} className="text-xs text-amber-700 hover:underline">{x.is_active ? t("Suspend") : t("Activate")}</button>
                    <button onClick={() => onDelete(x.slug)} className="text-xs text-red-600 hover:underline">{t("Delete")}</button>
                  </td>
                </tr>
              ))}
              {tenants.length === 0 && <tr><td colSpan={5} className="px-5 py-10 text-center text-gray-400">{t("No companies yet")}</td></tr>}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
