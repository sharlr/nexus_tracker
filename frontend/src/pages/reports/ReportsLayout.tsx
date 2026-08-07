// NEXUS RAJAN TRACKER PRO — ReportsLayout
// Report hub with nested report pages
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { NavLink, Outlet } from "react-router-dom";

const TABS = [
  { to: "checkin", label: "Check-in" },
  { to: "visits", label: "Visits" },
  { to: "location", label: "Location" },
  { to: "materials", label: "Materials" },
];

export default function ReportsLayout() {
  return (
    <div className="p-6">
      <h1 className="text-xl font-semibold text-gray-900 mb-4">Reports</h1>
      <div className="flex gap-2 mb-6 border-b border-gray-200 pb-2">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) =>
              `px-3 py-1.5 text-sm rounded-lg ${
                isActive ? "bg-blue-50 text-blue-700 font-medium" : "text-gray-500 hover:bg-gray-50"
              }`
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </div>
      <Outlet />
    </div>
  );
}
