// NEXUS RAJAN TRACKER PRO — Main admin layout with sidebar
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "../../store/authStore";

const NAV = [
  { to: "/", label: "dashboard", icon: "🏠", roles: ["admin","manager","supervisor","hr"] },
  { to: "/map", label: "live_map", icon: "📍", roles: ["admin","manager","supervisor","hr"] },
  { to: "/replay", label: "route_replay", icon: "🔄", roles: ["admin","manager","supervisor"] },
  { to: "/employees", label: "employees", icon: "👥", roles: ["admin","manager","supervisor"] },
  { to: "/clients", label: "clients", icon: "🏢", roles: ["admin","manager","supervisor"] },
  { to: "/tasks", label: "tasks", icon: "☑️", roles: ["admin","manager","supervisor","hr"] },
  { to: "/alerts", label: "alerts", icon: "🔔", roles: ["admin","manager","supervisor","hr"] },
  { to: "/reports/checkin", label: "reports", icon: "📊", roles: ["admin","manager","hr","supervisor"] },
];

export default function AdminLayout() {
  const { t, i18n } = useTranslation();
  const { fullName, tenantName, tenantLogo, role, logout } = useAuthStore();
  const nav = useNavigate();

  const visibleNav = NAV.filter(n => n.roles.includes(role || ""));

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-56 flex-shrink-0 flex flex-col border-r border-gray-200 bg-white">
        {/* Logo area */}
        <div className="p-4 border-b border-gray-100" style={{ background: "#0D1F3C" }}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0 overflow-hidden">
              {tenantLogo
                ? <img src={tenantLogo} className="w-full h-full object-contain" alt="logo"/>
                : <span className="text-white text-xs font-bold">{tenantName?.slice(0,2) || "NR"}</span>}
            </div>
            <div className="min-w-0">
              <div className="text-white text-xs font-semibold truncate">TRACKER PRO</div>
              <div className="text-amber-400 text-xs truncate">{tenantName}</div>
            </div>
          </div>
        </div>

        {/* Nav items */}
        <nav className="flex-1 py-3 overflow-y-auto">
          {visibleNav.map(item => (
            <NavLink key={item.to} to={item.to} end={item.to === "/"}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 text-sm transition-all mx-2 rounded-lg mb-0.5
                 ${isActive ? "bg-blue-50 text-blue-700 font-medium" : "text-gray-600 hover:bg-gray-50"}`
              }>
              <span className="text-base">{item.icon}</span>
              <span>{t(item.label)}</span>
            </NavLink>
          ))}
        </nav>

        {/* User + lang footer */}
        <div className="p-3 border-t border-gray-100">
          <div className="flex gap-1 mb-3">
            {["EN","FR","IT"].map(l => (
              <button key={l} onClick={() => { i18n.changeLanguage(l.toLowerCase()); localStorage.setItem("nt_lang",l.toLowerCase()); }}
                className={`flex-1 text-xs py-1 rounded-md font-medium transition-all
                  ${i18n.language===l.toLowerCase()?"bg-blue-600 text-white":"text-gray-500 hover:bg-gray-100"}`}>
                {l}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 text-xs font-semibold">
              {fullName?.slice(0,2).toUpperCase() || "U"}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium text-gray-800 truncate">{fullName}</div>
              <div className="text-xs text-gray-400 capitalize">{role}</div>
            </div>
            <button onClick={() => { logout(); nav("/login"); }}
              className="text-gray-400 hover:text-red-500 text-lg" title="Sign out">⏻</button>
          </div>
          <p className="text-center text-gray-400 text-xs mt-2">© NEXUS RAJAN 2026</p>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
