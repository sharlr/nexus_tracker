// NEXUS RAJAN TRACKER PRO — Reports hub
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { NavLink, Outlet } from "react-router-dom";
import { useTranslation } from "react-i18next";

const TABS = [
  { to: "daily", label: "Daily summary" },
  { to: "checkin", label: "Check-in / out" },
  { to: "visits", label: "Visits" },
  { to: "materials", label: "Materials" },
  { to: "location", label: "Current locations" },
];

export default function ReportsLayout() {
  const { t } = useTranslation();
  return (
    <div className="flex h-full flex-col">
      <nav className="no-print flex gap-1 border-b border-line bg-white px-6 pt-2" aria-label={t("Reports")}>
        {TABS.map(tab => (
          <NavLink key={tab.to} to={tab.to}
            className={({ isActive }) => `-mb-px border-b-2 px-3 py-2 text-sm ${isActive ? "border-brand font-medium text-brand-dark" : "border-transparent text-muted hover:text-ink"}`}>
            {t(tab.label)}
          </NavLink>
        ))}
      </nav>
      <div className="flex min-h-0 flex-1 flex-col"><Outlet /></div>
    </div>
  );
}
