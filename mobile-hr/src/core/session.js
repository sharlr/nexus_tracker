// Server connection, login session and saved fingerprint credentials
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import axios from "axios";

const K = { site: "nt_site", slug: "nt_slug", token: "nt_token", user: "nt_user", lang: "nt_lang", duty: "nt_duty_today", shift: "nt_shift_active" };
export const KEYS = K;

/** "192.168.1.20:8010" → "http://192.168.1.20:8010"; "tr.example.com" → "https://tr.example.com" */
export function normalizeServer(input) {
  let s = (input || "").trim().replace(/\/+$/, "");
  if (!s) return "";
  if (!/^https?:\/\//i.test(s)) s = (/^(\d{1,3}\.){3}\d{1,3}(:\d+)?$/.test(s) || /^localhost(:\d+)?$/i.test(s) ? "http://" : "https://") + s;
  return s;
}

export async function getConnection() {
  const [[, site], [, slug], [, token]] = await AsyncStorage.multiGet([K.site, K.slug, K.token]);
  return { site, slug, token };
}

/** Axios instance that always targets the saved server and company. */
export const api = axios.create({ timeout: 20000 });
api.interceptors.request.use(async (config) => {
  const { site, slug, token } = await getConnection();
  config.baseURL = `${site}/api/v1`;
  if (slug) config.headers["X-Tenant-Slug"] = slug;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let onSessionExpired = null;
export const setSessionExpiredHandler = (fn) => { onSessionExpired = fn; };
api.interceptors.response.use((r) => r, async (err) => {
  if (err.response?.status === 401 && !String(err.config?.url || "").includes("/auth/login")) {
    await AsyncStorage.multiRemove([K.token, K.user]);
    onSessionExpired?.();
  }
  return Promise.reject(err);
});

export async function connect(server, company) {
  const site = normalizeServer(server);
  const slug = company.trim().toLowerCase();
  const r = await axios.get(`${site}/api/v1/auth/tenant-info`, { headers: { "X-Tenant-Slug": slug }, timeout: 15000 });
  await AsyncStorage.multiSet([[K.site, site], [K.slug, slug], ["nt_company", JSON.stringify(r.data)]]);
  return r.data;
}

export async function getCompany() {
  const raw = await AsyncStorage.getItem("nt_company");
  return raw ? JSON.parse(raw) : null;
}

export async function signIn(email, password, allowedRoles) {
  // React Native's URLSearchParams has no toString(), so encode the form by hand
  const form = `username=${encodeURIComponent(email.trim())}&password=${encodeURIComponent(password)}`;
  const { site, slug } = await getConnection();
  const r = await axios.post(`${site}/api/v1/auth/login`, form, {
    headers: { "X-Tenant-Slug": slug, "Content-Type": "application/x-www-form-urlencoded" }, timeout: 20000,
  });
  if (!allowedRoles.includes(r.data.role)) {
    const err = new Error("wrong_app");
    err.role = r.data.role;
    throw err;
  }
  await AsyncStorage.multiSet([[K.token, r.data.access_token], [K.user, JSON.stringify(r.data)]]);
  return r.data;
}

export async function getUser() {
  const raw = await AsyncStorage.getItem(K.user);
  return raw ? JSON.parse(raw) : null;
}

export async function signOut() {
  await AsyncStorage.multiRemove([K.token, K.user, K.duty, K.shift]);
}

export async function forgetServer() {
  await signOut();
  await AsyncStorage.multiRemove([K.site, K.slug, "nt_company"]);
  await disableBiometric();
}

// ── Fingerprint login: credentials live in the Android keystore (expo-secure-store) ──
const BIO = "nt_bio_credentials";
export const saveBiometric = (email, password) => SecureStore.setItemAsync(BIO, JSON.stringify({ email, password }));
export const loadBiometric = async () => {
  const raw = await SecureStore.getItemAsync(BIO);
  return raw ? JSON.parse(raw) : null;
};
export const disableBiometric = () => SecureStore.deleteItemAsync(BIO);
