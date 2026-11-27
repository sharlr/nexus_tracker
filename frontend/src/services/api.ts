// NEXUS RAJAN TRACKER PRO — Axios API client
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import axios from "axios";

const api = axios.create({ baseURL: "/api/v1", timeout: 30000 });

// Inject tenant slug + auth token on every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("nt_token");
  const slug = localStorage.getItem("nt_slug");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (slug) config.headers["X-Tenant-Slug"] = slug;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401) {
      const role = (() => {
        try {
          return JSON.parse(localStorage.getItem("nt_auth") || "{}")?.state?.role;
        } catch {
          return null;
        }
      })();
      ["nt_auth", "nt_token", "nt_slug"].forEach(k => localStorage.removeItem(k)); // keep the language choice
      window.location.href = role === "superadmin" ? "/superadmin/login" : role === "customer" ? "/portal/login" : "/login";
    }
    return Promise.reject(err);
  }
);

export default api;

// Auth
export const loginSuperAdmin = (email: string, password: string) =>
  api.post("/auth/superadmin/login", new URLSearchParams({ username: email, password }));

export const loginTenant = (email: string, password: string) =>
  api.post("/auth/login", new URLSearchParams({ username: email, password }));

export const getTenantInfo = () => api.get("/auth/tenant-info");

// Superadmin
export const getDashboard = () => api.get("/superadmin/dashboard");
export const listTenants = () => api.get("/superadmin/tenants");
export const createTenant = (data: any) => api.post("/superadmin/tenants", data);
export const updateTenant = (slug: string, data: any) => api.patch(`/superadmin/tenants/${slug}`, data);
export const deleteTenant = (slug: string) => api.delete(`/superadmin/tenants/${slug}`);
export const uploadLogo = (slug: string, file: File) => {
  const form = new FormData(); form.append("file", file);
  return api.post(`/superadmin/tenants/${slug}/logo`, form);
};
export const addBilling = (tenantId: number, data: any) => api.post(`/superadmin/billing/${tenantId}`, null, { params: data });

// Employees
export const listEmployees = (params?: any) => api.get("/employees", { params });
export const createEmployee = (data: any) => api.post("/employees", data);
export const updateEmployee = (id: number, data: any) => api.patch(`/employees/${id}`, data);
export const getLiveStatus = (id: number) => api.get(`/employees/${id}/live-status`);

// Duty schedules
export const getDutySchedule = (empId: number, year: number, month: number) =>
  api.get(`/duty/${empId}`, { params: { year, month } });
export const upsertDuty = (data: any) => api.post("/duty/upsert", data);
export const bulkUpsertDuty = (data: any) => api.post("/duty/bulk", data);
export const deleteDutyDay = (empId: number, schedDate: string) =>
  api.delete(`/duty/${empId}/${schedDate}`);

// Reports
export const reportCheckin = (params: any) => api.get("/reports/checkin", { params });
export const reportVisits = (params: any) => api.get("/reports/visits", { params });
export const reportCurrentLocation = () => api.get("/reports/current-location");
export const reportMaterials = (params: any) => api.get("/reports/materials", { params });
export const hrTeamStatus = () => api.get("/reports/hr/team-status");

// Map / GPS
export const getRoute = (empId: number, forDate: string) =>
  api.get(`/checkin/route/${empId}`, { params: { for_date: forDate } });

// Tasks
export const listTasks = (params?: any) => api.get("/tasks", { params });
export const createTask = (data: any) => api.post("/tasks", data);
export const updateTask = (id: number, data: any) => api.patch(`/tasks/${id}`, data);
export const completeTask = (id: number) => api.post(`/tasks/${id}/complete`);

// Alerts
export const getAlerts = (params?: any) => api.get("/alerts", { params });
export const markAlertRead = (id: number) => api.post(`/alerts/${id}/read`);
export const markAllAlertsRead = () => api.post("/alerts/mark-all-read");

// Clients
export const listClients = (params?: any) => api.get("/clients", { params });
export const startVisit = (data: any) => api.post("/visits/start", data);
export const endVisit = (visitId: number, data: any) => api.post(`/visits/${visitId}/end`, data);

// HR
export const getHRSettings = () => api.get("/hr/notif-settings");
export const saveHRSettings = (data: any) => api.post("/hr/notif-settings", data);
export const getMonitoredEmployees = () => api.get("/hr/monitored-employees");
export const setMonitoredEmployees = (ids: number[]) => api.post("/hr/monitored-employees", ids);
export const getEmployeeJourney = (empId: number, dateFrom: string, dateTo: string) =>
  api.get(`/hr/journey/${empId}`, { params: { date_from: dateFrom, date_to: dateTo } });

// Additional
export const getEmployees = (params?: any) => api.get("/employees", { params });
export const createClient = (data: any) => api.post("/clients", data);

// Daily report
export const reportDaily = (forDate: string) => api.get("/reports/daily", { params: { for_date: forDate } });

// Clients (admin) + customer portal accounts
export const updateClient = (id: number, data: any) => api.patch(`/clients/${id}`, data);
export const importClients = (rows: any[]) => api.post("/clients/import", rows);
export const listPortalUsers = (clientId: number) => api.get(`/clients/${clientId}/portal-users`);
export const createPortalUser = (clientId: number, data: any) => api.post(`/clients/${clientId}/portal-users`, data);
export const setPortalUserActive = (id: number, isActive: boolean) =>
  api.patch(`/clients/portal-users/${id}`, null, { params: { is_active: isActive } });

// Tasks (detail, checklist, comments)
export const getTask = (id: number) => api.get(`/tasks/${id}`);
export const addTaskComment = (id: number, content: string) => api.post(`/tasks/${id}/comments`, { content });
export const addChecklistItem = (taskId: number, item: string) => api.post(`/tasks/${taskId}/checklist`, { item });
export const updateChecklistItem = (itemId: number, data: any) => api.patch(`/tasks/checklist/${itemId}`, data);
export const deleteChecklistItem = (itemId: number) => api.delete(`/tasks/checklist/${itemId}`);

// Alerts / visits
export const getUnreadAlertCount = () => api.get("/alerts/unread-count");
export const getVisitFull = (id: number) => api.get(`/visits/${id}/full`);

// Customer portal
export const portalLogin = (email: string, password: string) =>
  api.post("/portal/login", new URLSearchParams({ username: email, password }));
export const portalMe = () => api.get("/portal/me");
export const portalTasks = () => api.get("/portal/tasks");
export const portalTask = (id: number) => api.get(`/portal/tasks/${id}`);
export const portalComment = (id: number, content: string) => api.post(`/portal/tasks/${id}/comments`, { content });
export const portalRequest = (data: any) => api.post("/portal/requests", data);
export const portalVisits = () => api.get("/portal/visits");
