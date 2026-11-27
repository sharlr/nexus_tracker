// HR app API calls
import { api } from "./session";

export const getMe = () => api.get("/auth/me");
export const getTeamStatus = () => api.get("/reports/hr/team-status");
export const getDaily = (day) => api.get("/reports/daily", { params: { for_date: day } });
export const listEmployees = () => api.get("/employees");
export const getLiveStatus = (id) => api.get(`/employees/${id}/live-status`);
export const getRoute = (id, day) => api.get(`/checkin/route/${id}`, { params: { for_date: day } });
export const getVisits = (from, to, employeeId) => api.get("/reports/visits", { params: { date_from: from, date_to: to, employee_id: employeeId } });

export const getAlerts = (params) => api.get("/alerts", { params });
export const getUnreadCount = () => api.get("/alerts/unread-count");
export const markAlertRead = (id) => api.post(`/alerts/${id}/read`);
export const markAllRead = () => api.post("/alerts/mark-all-read");

export const getNotifSettings = () => api.get("/hr/notif-settings");
export const saveNotifSettings = (data) => api.post("/hr/notif-settings", data);
export const getMonitored = () => api.get("/hr/monitored-employees");
export const setMonitored = (ids) => api.post("/hr/monitored-employees", ids);
