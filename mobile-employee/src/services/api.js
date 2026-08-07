// NEXUS RAJAN TRACKER EMPLOYEE — API service
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";

const api = axios.create({ timeout: 30000 });

api.interceptors.request.use(async (config) => {
  const [site, token, slug] = await AsyncStorage.multiGet(["nt_site","nt_token","nt_slug"])
    .then(pairs => pairs.map(([,v]) => v));
  config.baseURL = `${site}/api/v1`;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (slug) config.headers["X-Tenant-Slug"] = slug;
  return config;
});

export const getTenantBranding = async (subdomain) => {
  const url = `https://${subdomain}.tr.nexusrajan.dj`;
  await AsyncStorage.setItem("nt_site", url);
  await AsyncStorage.setItem("nt_slug", subdomain);
  const r = await api.get("/auth/tenant-info");
  return r.data;
};

export const login = async (email, password) => {
  const form = new URLSearchParams({ username: email, password });
  const r = await api.post("/auth/login", form);
  await AsyncStorage.setItem("nt_token", r.data.access_token);
  return r.data;
};

// GPS
export const sendPing = (payload) => api.post("/checkin/ping", payload);
export const checkIn = (payload) => api.post("/checkin/check-in", payload);
export const checkOut = (payload) => api.post("/checkin/check-out", payload);
export const getTodayShift = () => api.get("/checkin/today");
export const getTodayDuty = (empId) => api.get(`/duty/mobile/${empId}/today`);

// Visits
export const listClients = () => api.get("/visits/clients");
export const startVisit = (data) => api.post("/visits/start", data);
export const endVisit = (visitId, data) => api.post(`/visits/${visitId}/end`, data);
export const getTodayVisits = () => api.get("/visits/today");
export const getVisitFull = (id) => api.get(`/visits/${id}/full`);
export const addComment = (visitId, content) => api.post(`/visits/${visitId}/comments`, { content });
export const addMaterials = (visitId, materials) => api.post(`/visits/${visitId}/materials`, materials);

export const addPhoto = async (visitId, imageUri, lat, lng, caption) => {
  const form = new FormData();
  form.append("file", { uri: imageUri, type: "image/jpeg", name: "photo.jpg" });
  if (caption) form.append("caption", caption);
  if (lat) form.append("latitude", lat);
  if (lng) form.append("longitude", lng);
  return api.post(`/visits/${visitId}/photos`, form, {
    headers: { "Content-Type": "multipart/form-data" }
  });
};

// Tasks
export const listTasks = (params) => api.get("/tasks", { params });
export const completeTask = (id) => api.post(`/tasks/${id}/complete`);
export const addTaskComment = (id, content) => api.post(`/tasks/${id}/comments`, { content });

export default api;
