// Employee app API calls
import { api } from "./session";

export const getMe = () => api.get("/auth/me");

// Shift + GPS
export const sendPing = (payload) => api.post("/checkin/ping", payload);
export const checkIn = (payload) => api.post("/checkin/check-in", payload);
export const checkOut = (payload) => api.post("/checkin/check-out", payload);
export const getTodayShift = () => api.get("/checkin/today");
export const getMyRoute = (empId, day) => api.get(`/checkin/route/${empId}`, { params: { for_date: day } });

// Visits
export const listClients = () => api.get("/visits/clients");
export const startVisit = (data) => api.post("/visits/start", data);
export const endVisit = (visitId, data) => api.post(`/visits/${visitId}/end`, data);
export const getTodayVisits = () => api.get("/visits/today");
export const getVisitFull = (id) => api.get(`/visits/${id}/full`);
export const addVisitComment = (visitId, content) => api.post(`/visits/${visitId}/comments`, { content });
export const addMaterials = (visitId, materials) => api.post(`/visits/${visitId}/materials`, materials);

const upload = (url, uri, name, type, extra = {}) => {
  const form = new FormData();
  form.append("file", { uri, name, type });
  return api.post(url, form, { headers: { "Content-Type": "multipart/form-data" }, params: extra, timeout: 60000 });
};
export const addPhoto = (visitId, uri, lat, lng) =>
  upload(`/visits/${visitId}/photos`, uri, "photo.jpg", "image/jpeg", { latitude: lat ?? undefined, longitude: lng ?? undefined });
export const addSignature = (visitId, uri) => upload(`/visits/${visitId}/signature`, uri, "signature.png", "image/png");

// Tasks
export const listTasks = () => api.get("/tasks");
export const getTask = (id) => api.get(`/tasks/${id}`);
export const setTaskStatus = (id, status) => api.patch(`/tasks/${id}`, { status });
export const completeTask = (id) => api.post(`/tasks/${id}/complete`);
export const addTaskComment = (id, content) => api.post(`/tasks/${id}/comments`, { content });
export const toggleChecklist = (itemId, isDone) => api.patch(`/tasks/checklist/${itemId}`, { is_done: isDone });
