// NEXUS RAJAN TRACKER PRO — Tenant login page with client branding
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import { loginTenant, getTenantInfo } from "../../services/api";
import { useAuthStore } from "../../store/authStore";

export default function LoginPage() {
  const { t, i18n } = useTranslation();
  const nav = useNavigate();
  const { setAuth, token } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [tenantInfo, setTenantInfo] = useState<any>(null);
  const [role, setRole] = useState("admin");

  const slug = window.location.hostname.split(".")[0];

  useEffect(() => {
    if (token) { nav("/"); return; }
    if (slug && slug !== "admin") {
      localStorage.setItem("nt_slug", slug);
      getTenantInfo().then(r => setTenantInfo(r.data)).catch(() => {});
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await loginTenant(email, password);
      const d = res.data;
      setAuth({ token: d.access_token, role: d.role, fullName: d.full_name,
                slug, tenantName: d.tenant_name, tenantLogo: d.tenant_logo,
                language: d.language });
      i18n.changeLanguage(d.language || "en");
      nav("/");
    } catch {
      toast.error("Invalid credentials");
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left panel — branding */}
      <div className="hidden lg:flex w-[420px] flex-shrink-0 flex-col items-center justify-center gap-6 px-10"
           style={{ background: "#0D1F3C", borderRight: "4px solid #C9963D" }}>
        <div className="w-24 h-24 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center overflow-hidden">
          {tenantInfo?.logo_url
            ? <img src={tenantInfo.logo_url} alt="Logo" className="w-full h-full object-contain p-2"/>
            : <span className="text-3xl font-semibold text-white">
                {tenantInfo?.name?.slice(0,2).toUpperCase() || "NR"}
              </span>
          }
        </div>
        <div className="text-center">
          <div className="text-white text-xl font-semibold">NEXUS RAJAN<br/>TRACKER PRO</div>
          <div className="text-amber-400 text-sm mt-2 font-medium tracking-wider">
            {tenantInfo?.name?.toUpperCase() || "WORKSPACE"}
          </div>
        </div>
        <div className="space-y-3 w-full mt-4">
          {[["Live GPS tracking","map-pin"],["Visit & task management","check-square"],
            ["4 detailed reports","bar-chart-2"],["Isolated tenant data","shield"]
          ].map(([label]) => (
            <div key={label} className="flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-amber-400 flex-shrink-0"/>
              <span className="text-white/70 text-sm">{label}</span>
            </div>
          ))}
        </div>
        <div className="text-white/30 text-xs text-center mt-auto">
          © Copyright NEXUS RAJAN 2026 DJIBOUTI
        </div>
      </div>

      {/* Right panel — form */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 bg-gray-50 relative">
        <div className="absolute top-4 right-4 flex gap-2">
          {["EN","FR","IT"].map(l => (
            <button key={l} onClick={() => { i18n.changeLanguage(l.toLowerCase()); localStorage.setItem("nt_lang", l.toLowerCase()); }}
              className={`px-3 py-1 text-xs rounded-lg border font-medium transition-all
                ${i18n.language === l.toLowerCase() ? "bg-blue-600 text-white border-blue-600" : "border-gray-300 text-gray-500 hover:border-gray-400"}`}>
              {l}
            </button>
          ))}
        </div>

        <div className="w-full max-w-sm">
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-xl bg-gray-800 flex items-center justify-center">
              {tenantInfo?.logo_url
                ? <img src={tenantInfo.logo_url} className="w-full h-full object-contain p-1" alt="Logo"/>
                : <span className="text-white text-sm font-bold">{tenantInfo?.name?.slice(0,2) || "NR"}</span>}
            </div>
            <div>
              <div className="font-semibold text-gray-900 text-sm">NEXUS RAJAN TRACKER PRO</div>
              <div className="text-amber-600 text-xs font-medium">{tenantInfo?.name || ""}</div>
            </div>
          </div>

          <h1 className="text-2xl font-semibold text-gray-900 mb-1">{t("sign_in")}</h1>
          <p className="text-gray-500 text-sm mb-6">
            {t("sign_in_to")} {tenantInfo?.name || "your workspace"}
          </p>

          {/* Role selector */}
          <div className="flex gap-2 mb-5">
            {["admin","manager","supervisor","hr"].map(r => (
              <button key={r} onClick={() => setRole(r)}
                className={`flex-1 py-2 text-xs font-medium rounded-lg border transition-all capitalize
                  ${role === r ? "bg-blue-50 border-blue-500 text-blue-700" : "border-gray-200 text-gray-500"}`}>
                {r}
              </button>
            ))}
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1.5">{t("email")}</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} required
                className="w-full h-10 border border-gray-300 rounded-lg px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="you@company.com"/>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 block mb-1.5">{t("password")}</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)} required
                className="w-full h-10 border border-gray-300 rounded-lg px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="••••••••"/>
            </div>
            <button type="submit" disabled={loading}
              className="w-full h-11 rounded-xl font-medium text-white text-sm transition-all disabled:opacity-60"
              style={{ background: "#0D1F3C" }}>
              {loading ? "Signing in..." : `${t("sign_in_to")} ${tenantInfo?.name || "workspace"}`}
            </button>
          </form>

          <div className="flex items-center gap-3 my-4">
            <div className="flex-1 h-px bg-gray-200"/>
            <span className="text-xs text-gray-400">or</span>
            <div className="flex-1 h-px bg-gray-200"/>
          </div>

          <button className="w-full h-10 border border-gray-300 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition-all flex items-center justify-center gap-2">
            🔑 Sign in with fingerprint
          </button>

          <div className="flex items-center gap-2 mt-5 justify-center">
            <div className="w-2 h-2 rounded-full bg-green-500"/>
            <span className="text-xs text-gray-400">Secured by NEXUS RAJAN · EN / FR / IT</span>
          </div>
          <p className="text-center text-xs text-gray-400 mt-3">© Copyright NEXUS RAJAN 2026 DJIBOUTI</p>
        </div>
      </div>
    </div>
  );
}
