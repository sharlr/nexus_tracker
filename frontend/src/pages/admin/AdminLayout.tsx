// NEXUS RAJAN TRACKER PRO — Admin console layout (Super Tracker guide: ERPNext palette, sectioned sidebar)
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useState } from "react";
import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "../../store/authStore";
import { getUnreadAlertCount, listTasks } from "../../services/api";
import { roleLabel } from "../../lib/format";
import LanguageSwitch from "../../components/LanguageSwitch";

type Item = { to: string; label: string; roles: string[]; badge?: "tasks" | "alerts"; end?: boolean };
const ALL = ["admin", "manager", "supervisor", "hr"];
const SECTIONS: { title: string; items: Item[] }[] = [
  { title: "operations", items: [
    { to: "/map", label: "live_map", roles: ALL },
    { to: "/", label: "dashboard", roles: ALL, end: true },
    { to: "/replay", label: "route_replay", roles: ["admin", "manager", "supervisor", "hr"] },
    { to: "/tasks", label: "tasks", roles: ALL, badge: "tasks" },
    { to: "/visits", label: "client_visits", roles: ALL },
  ] },
  { title: "management", items: [
    { to: "/employees", label: "employees", roles: ["admin", "manager", "supervisor", "hr"] },
    { to: "/alerts", label: "alerts", roles: ALL, badge: "alerts" },
    { to: "/reports", label: "reports", roles: ALL },
    { to: "/clients", label: "clients", roles: ["admin", "manager", "supervisor"] },
    { to: "/access", label: "user_access", roles: ["admin", "manager"] },
  ] },
];

export default function AdminLayout() {
  const { t } = useTranslation();
  const { fullName, tenantName, tenantLogo, role, logout } = useAuthStore();
  const nav = useNavigate();
  const [badges, setBadges] = useState({ tasks: 0, alerts: 0 });

  useEffect(() => {
    const refresh = () => {
      getUnreadAlertCount().then(r => setBadges(b => ({ ...b, alerts: r.data.count }))).catch(() => {});
      listTasks().then(r => setBadges(b => ({ ...b, tasks: r.data.filter((x: any) => x.status === "open" || x.status === "in_progress").length }))).catch(() => {});
    };
    refresh();
    const i = setInterval(refresh, 30000);
    window.addEventListener("nt:refresh-badges", refresh);
    return () => { clearInterval(i); window.removeEventListener("nt:refresh-badges", refresh); };
  }, []);

  return (
    <div className="flex h-screen overflow-hidden bg-canvas">
      <aside className="no-print flex w-56 flex-shrink-0 flex-col border-r border-line bg-white">
        <div className="flex items-center gap-2.5 border-b border-line px-4 py-3.5">
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center overflow-hidden rounded-md bg-brand">
            {tenantLogo
              ? <img src={tenantLogo} className="h-full w-full bg-white object-contain" alt="" />
              : <span className="text-xs font-bold text-white">{(tenantName || "Super Tracker").split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase()}</span>}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-ink">{tenantName || "Super Tracker"}</div>
            <div className="text-[11px] text-muted">{t("Tracker Pro")}</div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto py-2" aria-label={t("Main menu")}>
          {SECTIONS.map(sec => {
            const items = sec.items.filter(i => i.roles.includes(role || ""));
            if (!items.length) return null;
            return (
              <div key={sec.title} className="mb-2">
                <div className="px-4 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-wider text-muted">{t(sec.title)}</div>
                {items.map(item => (
                  <NavLink key={item.to} to={item.to} end={item.end}
                    className={({ isActive }) =>
                      `flex items-center justify-between border-l-[3px] py-1.5 pl-[13px] pr-4 text-sm transition
                       ${isActive ? "border-brand bg-brand-light font-medium text-brand-dark" : "border-transparent text-[#4C5A67] hover:bg-canvas"}`}>
                    <span>{t(item.label)}</span>
                    {item.badge && badges[item.badge] > 0 && (
                      <span className="rounded-full bg-red-500 px-1.5 text-[10px] font-semibold leading-4 text-white">{badges[item.badge]}</span>
                    )}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>

        <div className="border-t border-line p-3">
          <LanguageSwitch className="mb-2.5" />
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-medium">{fullName}</div>
              <div className="text-[11px] text-muted">{roleLabel(role)}</div>
            </div>
            <button onClick={() => { logout(); nav("/login"); }} className="text-xs text-muted hover:text-red-600">{t("logout")}</button>
          </div>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
