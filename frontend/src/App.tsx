// NEXUS RAJAN TRACKER PRO — Root router
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import type { ReactElement } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { useAuthStore } from "./store/authStore";

// Auth
import LoginPage from "./pages/auth/LoginPage";
import SuperAdminLoginPage from "./pages/auth/SuperAdminLoginPage";

// Super-admin
import SuperAdminLayout from "./pages/superadmin/SuperAdminLayout";
import SADashboard from "./pages/superadmin/SADashboard";
import SATenantsPage from "./pages/superadmin/SATenantsPage";
import SATenantDetail from "./pages/superadmin/SATenantDetail";
import SABillingPage from "./pages/superadmin/SABillingPage";

// Admin / Manager
import AdminLayout from "./pages/admin/AdminLayout";
import AdminDashboard from "./pages/admin/AdminDashboard";
import EmployeesPage from "./pages/admin/EmployeesPage";
import VisitsPage from "./pages/admin/VisitsPage";
import UserAccessPage from "./pages/admin/UserAccessPage";
import DutyCalendarPage from "./pages/admin/DutyCalendarPage";
import ClientsPage from "./pages/admin/ClientsPage";
import TasksPage from "./pages/admin/TasksPage";
import AlertsPage from "./pages/admin/AlertsPage";
import LiveMapPage from "./pages/map/LiveMapPage";
import RouteReplayPage from "./pages/map/RouteReplayPage";

// Reports
import ReportsLayout from "./pages/reports/ReportsLayout";
import CheckinReport from "./pages/reports/CheckinReport";
import VisitsReport from "./pages/reports/VisitsReport";
import LocationReport from "./pages/reports/LocationReport";
import MaterialsReport from "./pages/reports/MaterialsReport";
import DailyReport from "./pages/reports/DailyReport";

// Customer portal
import PortalLoginPage from "./pages/portal/PortalLoginPage";
import PortalPage from "./pages/portal/PortalPage";

const homeFor = (role?: string | null) => role === "superadmin" ? "/superadmin" : role === "customer" ? "/portal" : "/";

const ProtectedRoute = ({ children, roles }: { children: ReactElement; roles?: string[] }) => {
  const { token, role } = useAuthStore();
  if (!token) {
    return <Navigate to={roles?.includes("superadmin") ? "/superadmin/login" : roles?.includes("customer") ? "/portal/login" : "/login"} replace />;
  }
  if (roles && role && !roles.includes(role)) {
    return <Navigate to={homeFor(role)} replace />;
  }
  return children;
};

export default function App() {
  return (
    <BrowserRouter>
      <Toaster position="top-right" />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/superadmin/login" element={<SuperAdminLoginPage />} />
        <Route path="/portal/login" element={<PortalLoginPage />} />
        <Route path="/portal" element={<ProtectedRoute roles={["customer"]}><PortalPage /></ProtectedRoute>} />

        {/* Super-admin */}
        <Route path="/superadmin" element={
          <ProtectedRoute roles={["superadmin"]}><SuperAdminLayout /></ProtectedRoute>
        }>
          <Route index element={<SADashboard />} />
          <Route path="tenants" element={<SATenantsPage />} />
          <Route path="tenants/:slug" element={<SATenantDetail />} />
          <Route path="billing" element={<SABillingPage />} />
        </Route>

        {/* Tenant admin / manager / supervisor */}
        <Route path="/" element={
          <ProtectedRoute roles={["admin","manager","supervisor","hr"]}><AdminLayout /></ProtectedRoute>
        }>
          <Route index element={<AdminDashboard />} />
          <Route path="employees" element={<EmployeesPage />} />
          <Route path="employees/:id" element={<EmployeesPage />} />
          <Route path="employees/:id/duty" element={<DutyCalendarPage />} />
          <Route path="clients" element={<ClientsPage />} />
          <Route path="tasks" element={<TasksPage />} />
          <Route path="visits" element={<VisitsPage />} />
          <Route path="access" element={<ProtectedRoute roles={["admin","manager"]}><UserAccessPage /></ProtectedRoute>} />
          <Route path="alerts" element={<AlertsPage />} />
          <Route path="map" element={<LiveMapPage />} />
          <Route path="replay" element={<RouteReplayPage />} />
          <Route path="reports" element={<ReportsLayout />}>
            <Route index element={<Navigate to="daily" replace />} />
            <Route path="daily" element={<DailyReport />} />
            <Route path="checkin" element={<CheckinReport />} />
            <Route path="visits" element={<VisitsReport />} />
            <Route path="location" element={<LocationReport />} />
            <Route path="materials" element={<MaterialsReport />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
