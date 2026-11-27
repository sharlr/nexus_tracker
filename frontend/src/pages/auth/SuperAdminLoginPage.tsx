// NEXUS RAJAN TRACKER PRO — Super-admin login (NEXUS RAJAN internal)
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import { loginSuperAdmin } from "../../services/api";
import { useAuthStore } from "../../store/authStore";
import LanguageSwitch from "../../components/LanguageSwitch";

export default function SuperAdminLoginPage() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { setAuth } = useAuthStore();
  const [email, setEmail] = useState("admin@nexusrajan.dj");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true);
    try {
      const res = await loginSuperAdmin(email, password);
      setAuth({ token: res.data.access_token, role: "superadmin", fullName: res.data.full_name, slug: "master" });
      nav("/superadmin");
    } catch { toast.error(t("Invalid email or password")); }
    finally { setLoading(false); }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-gray-900">
      <LanguageSwitch dark className="absolute right-4 top-4 w-28" />
      <div className="w-full max-w-sm bg-gray-800 rounded-2xl p-8 border border-gray-700">
        <div className="text-center mb-8">
          <div className="text-amber-400 text-2xl font-bold">NEXUS RAJAN</div>
          <div className="text-white text-sm mt-1">{t("Super-admin console")}</div>
          <div className="text-gray-500 text-xs mt-1">{t("All companies — restricted access")}</div>
        </div>
        <form onSubmit={handleLogin} className="space-y-4">
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} required aria-label={t("Email")}
            className="w-full h-11 bg-gray-700 border border-gray-600 rounded-xl px-4 text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            placeholder="admin@nexusrajan.dj" />
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} required aria-label={t("Password")}
            className="w-full h-11 bg-gray-700 border border-gray-600 rounded-xl px-4 text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            placeholder={t("Password")} />
          <button type="submit" disabled={loading}
            className="w-full h-11 bg-amber-500 hover:bg-amber-400 text-gray-900 font-semibold rounded-xl text-sm transition-all disabled:opacity-60">
            {loading ? t("Signing in…") : t("Sign in to super-admin")}
          </button>
        </form>
        <p className="text-center text-gray-600 text-xs mt-6">© Copyright NEXUS RAJAN 2026 DJIBOUTI</p>
      </div>
    </div>
  );
}
