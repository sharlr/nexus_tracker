// NEXUS RAJAN TRACKER PRO — Customer portal sign-in
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { portalLogin } from "../../services/api";
import { useAuthStore } from "../../store/authStore";
import LanguageSwitch from "../../components/LanguageSwitch";
import { useCompanyCode } from "../../lib/company";

export default function PortalLoginPage() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { setAuth, token, role } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const company = useCompanyCode();
  const tenant = company.info;

  useEffect(() => { if (token && role === "customer") nav("/portal"); }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.slug) { toast.error(t("Enter your company code")); return; }
    setLoading(true);
    company.select();
    try {
      const d = (await portalLogin(email, password)).data;
      setAuth({ token: d.access_token, role: "customer", fullName: d.full_name, slug: company.slug, tenantName: d.client_name, tenantLogo: d.tenant_logo });
      nav("/portal");
    } catch { toast.error(t("Invalid email or password")); }
    finally { setLoading(false); }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-canvas p-4">
      <LanguageSwitch className="absolute right-4 top-4 w-28" />
      <form onSubmit={submit} className="card w-full max-w-sm overflow-hidden">
        <div className="bg-brand px-6 py-6 text-center text-white">
          <div className="text-2xl">📍</div>
          <div className="text-lg font-semibold">{tenant?.name || "Super Tracker"}</div>
          <div className="text-xs text-white/80">{t("Customer Portal")}</div>
        </div>
        <div className="space-y-3 p-6">
          <div><h1 className="font-semibold">{t("Sign in")}</h1><p className="text-xs text-muted">{t("Use the email registered with your account")}</p></div>
          {!company.fromHost && (
            <label className="block text-xs font-medium">{t("Company code")}
              <input className="input mt-1" required value={company.code} onChange={e => company.setCode(e.target.value)} onBlur={() => company.lookup()}
                autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="demo" />
            </label>
          )}
          <label className="block text-xs font-medium">{t("Email")}
            <input className="input mt-1" type="email" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} />
          </label>
          <label className="block text-xs font-medium">{t("Password")}
            <input className="input mt-1" type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
          </label>
          <button className="btn-primary w-full !py-2" disabled={loading}>{loading ? t("Signing in…") : t("Sign in")}</button>
          <p className="text-center text-[11px] text-muted">{t("Staff?")} <a className="text-brand hover:underline" href="/login">{t("Sign in to the console")}</a></p>
        </div>
      </form>
    </div>
  );
}
