// NEXUS RAJAN TRACKER PRO — Tenant login page with client branding
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import { loginTenant } from "../../services/api";
import { useAuthStore } from "../../store/authStore";
import LanguageSwitch from "../../components/LanguageSwitch";
import { useCompanyCode } from "../../lib/company";

const FEATURES = ["Live GPS tracking", "Visit & task management", "Detailed reports", "Isolated company data"];

export default function LoginPage() {
  const { t, i18n } = useTranslation();
  const nav = useNavigate();
  const { setAuth, token } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const company = useCompanyCode();
  const tenantInfo = company.info;

  useEffect(() => { if (token) nav("/"); }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.slug) { toast.error(t("Enter your company code")); return; }
    setLoading(true);
    company.select();
    try {
      const d = (await loginTenant(email, password)).data;
      setAuth({ token: d.access_token, role: d.role, fullName: d.full_name, slug: company.slug,
                tenantName: d.tenant_name, tenantLogo: d.tenant_logo, language: d.language });
      // A language picked on this screen wins over the user's saved preference
      if (!localStorage.getItem("nt_lang_picked") && d.language) i18n.changeLanguage(d.language);
      nav("/");
    } catch (err: any) {
      toast.error(err?.response?.status === 404 ? t("Company not found. Check the company code.") : t("Invalid email or password"));
    } finally { setLoading(false); }
  };

  const companyName = tenantInfo?.name || t("your workspace");

  return (
    <div className="flex min-h-screen">
      <div className="hidden w-[420px] flex-shrink-0 flex-col items-center justify-center gap-6 px-10 lg:flex"
           style={{ background: "#0D1F3C", borderRight: "4px solid #C9963D" }}>
        <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl border border-white/20 bg-white/10">
          {tenantInfo?.logo_url
            ? <img src={tenantInfo.logo_url} alt={t("Logo")} className="h-full w-full object-contain p-2" />
            : <span className="text-3xl font-semibold text-white">{tenantInfo?.name?.slice(0, 2).toUpperCase() || "NR"}</span>}
        </div>
        <div className="text-center">
          <div className="text-xl font-semibold text-white">NEXUS RAJAN<br />TRACKER PRO</div>
          <div className="mt-2 text-sm font-medium tracking-wider text-amber-400">{tenantInfo?.name?.toUpperCase() || t("WORKSPACE")}</div>
        </div>
        <ul className="mt-4 w-full space-y-3">
          {FEATURES.map(label => (
            <li key={label} className="flex items-center gap-3">
              <span className="h-2 w-2 flex-shrink-0 rounded-full bg-amber-400" />
              <span className="text-sm text-white/70">{t(label)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-auto text-center text-xs text-white/30">© Copyright NEXUS RAJAN 2026 DJIBOUTI</div>
      </div>

      <div className="relative flex flex-1 flex-col items-center justify-center bg-gray-50 px-6">
        <LanguageSwitch className="absolute right-4 top-4 w-32" />
        <div className="w-full max-w-sm">
          <h1 className="mb-1 text-2xl font-semibold text-gray-900">{t("Sign in")}</h1>
          <p className="mb-6 text-sm text-gray-500">{t("Sign in to {{company}}", { company: companyName })}</p>

          <form onSubmit={handleLogin} className="space-y-4">
            {!company.fromHost && (
              <div>
                <label htmlFor="company" className="mb-1.5 block text-xs font-medium text-gray-600">{t("Company code")}</label>
                <input id="company" value={company.code} onChange={e => company.setCode(e.target.value)} onBlur={() => company.lookup()} required
                  autoCapitalize="none" autoCorrect="off" spellCheck={false}
                  className="h-10 w-full rounded-lg border border-gray-300 px-3 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="demo" />
              </div>
            )}
            <div>
              <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-gray-600">{t("Email")}</label>
              <input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="username"
                className="h-10 w-full rounded-lg border border-gray-300 px-3 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="you@company.com" />
            </div>
            <div>
              <label htmlFor="password" className="mb-1.5 block text-xs font-medium text-gray-600">{t("Password")}</label>
              <input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password"
                className="h-10 w-full rounded-lg border border-gray-300 px-3 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="••••••••" />
            </div>
            <button type="submit" disabled={loading}
              className="h-11 w-full rounded-xl text-sm font-medium text-white transition-all disabled:opacity-60" style={{ background: "#0D1F3C" }}>
              {loading ? t("Signing in…") : t("Sign in to {{company}}", { company: companyName })}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-gray-500">
            {t("Customer?")} <a className="text-brand hover:underline" href="/portal/login">{t("Open the customer portal")}</a>
          </p>
          <p className="mt-3 text-center text-xs text-gray-400">© Copyright NEXUS RAJAN 2026 DJIBOUTI</p>
        </div>
      </div>
    </div>
  );
}
