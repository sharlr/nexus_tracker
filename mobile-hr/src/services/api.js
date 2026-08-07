// NEXUS RAJAN TRACKER HR — API service
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";

const api = axios.create({ timeout: 30000 });

// Inject base URL, token, tenant slug
api.interceptors.request.use(async (config) => {
  const site = await AsyncStorage.getItem("nt_site") || "";
  const token = await AsyncStorage.getItem("nt_token") || "";
  const slug = await AsyncStorage.getItem("nt_slug") || "";
  config.baseURL = `${site}/api/v1`;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (slug) config.headers["X-Tenant-Slug"] = slug;
  return config;
});

export const setSite = async (subdomain) => {
  const url = `https://${subdomain}.tr.nexusrajan.dj`;
  await AsyncStorage.setItem("nt_site", url);
  await AsyncStorage.setItem("nt_slug", subdomain);
};

export const getTenantBranding = async (subdomain) => {
  await setSite(subdomain);
  const r = await api.get("/auth/tenant-info");
  return r.data;
};

export const login = async (email, password) => {
  const form = new URLSearchParams({ username: email, password });
  const r = await api.post("/auth/login", form);
  await AsyncStorage.setItem("nt_token", r.data.access_token);
  return r.data;
};

export const getHRSettings = () => api.get("/hr/notif-settings");
export const saveHRSettings = (data) => api.post("/hr/notif-settings", data);
export const getMonitoredEmployees = () => api.get("/hr/monitored-employees");
export const setMonitoredEmployees = (ids) => api.post("/hr/monitored-employees", ids);
export const getTeamStatus = () => api.get("/reports/hr/team-status");
export const getEmployeeJourney = (empId, dateFrom, dateTo) =>
  api.get(`/hr/journey/${empId}`, { params: { date_from: dateFrom, date_to: dateTo } });
export const listEmployees = (params) => api.get("/employees", { params });
export const getAlerts = (params) => api.get("/alerts", { params });
export default api;
