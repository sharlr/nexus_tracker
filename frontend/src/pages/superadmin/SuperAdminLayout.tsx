// NEXUS RAJAN TRACKER PRO — Super-admin layout with sidebar
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "../../store/authStore";
import LanguageSwitch from "../../components/LanguageSwitch";

const NAV = [
  { to: "/superadmin", label: "Dashboard", icon: "📊", end: true },
  { to: "/superadmin/tenants", label: "Companies", icon: "🏢", end: false },
  { to: "/superadmin/billing", label: "Billing", icon: "💳", end: false },
];

export default function SuperAdminLayout() {
  const { t } = useTranslation();
  const { fullName, logout } = useAuthStore();
  const nav = useNavigate();

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <aside className="w-56 flex-shrink-0 flex flex-col border-r border-gray-200 bg-gray-900">
        <div className="p-4 border-b border-gray-800">
          <div className="text-amber-400 text-sm font-bold tracking-wide">NEXUS RAJAN</div>
          <div className="text-white/60 text-xs mt-0.5">{t("Super-admin console")}</div>
        </div>

        <nav className="flex-1 py-3 overflow-y-auto">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 text-sm transition-all mx-2 rounded-lg mb-0.5
                 ${isActive ? "bg-amber-500/20 text-amber-400 font-medium" : "text-gray-400 hover:bg-gray-800 hover:text-white"}`
              }
            >
              <span>{item.icon}</span>
              <span>{t(item.label)}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-gray-800">
          <LanguageSwitch dark className="mb-2.5" />
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center text-amber-400 text-xs font-semibold">
              {fullName?.slice(0, 2).toUpperCase() || "SA"}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium text-gray-200 truncate">{fullName}</div>
              <div className="text-xs text-gray-500">{t("Super-admin")}</div>
            </div>
            <button
              onClick={() => {
                logout();
                nav("/superadmin/login");
              }}
              className="text-gray-500 hover:text-red-400 text-lg"
              title={t("Sign out")}
            >
              ⏻
            </button>
          </div>
          <p className="text-center text-gray-600 text-xs mt-2">© NEXUS RAJAN 2026</p>
        </div>
      </aside>

      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
