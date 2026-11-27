// Locale-aware display helpers (server timestamps are UTC ISO strings; show them in phone local time)
import i18n from "./i18n";

const pad = (n) => String(n).padStart(2, "0");

export const fmtTime = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const MONTHS = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  fr: ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."],
  it: ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"],
};
/** "27 Nov" / "27 nov." — Hermes on Android has no full Intl, so month names are built here. */
export const fmtDay = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso.length === 10 ? iso + "T00:00:00" : iso);
  return `${d.getDate()} ${(MONTHS[i18n.language] || MONTHS.en)[d.getMonth()]}`;
};
export const fmtDayTime = (iso) => (iso ? `${fmtDay(iso)} ${fmtTime(iso)}` : "—");

export const num = (v, digits = 1) => {
  const s = (Number(v) || 0).toFixed(digits);
  return i18n.language === "en" ? s : s.replace(".", ",");
};
export const km = (v) => `${num(v)} km`;

/** 382 → "6h 22" */
export const fmtDuration = (minutes) => {
  const m = Math.max(0, Math.round(Number(minutes) || 0));
  return m >= 60 ? `${Math.floor(m / 60)}h ${pad(m % 60)}` : `${m} min`;
};

export const minutesSince = (iso) => (iso ? (Date.now() - new Date(iso).getTime()) / 60000 : 0);

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const empCode = (id) => `EMP-${String(id).padStart(4, "0")}`;

const ROLE = { field_employee: "Field Employee", supervisor: "Supervisor", manager: "Manager", hr: "HR", admin: "Admin" };
export const roleLabel = (r) => i18n.t(ROLE[r] || r || "");

/** Toast-style error text: translated server message when known, otherwise the translated fallback. */
export const errText = (e, fallback = "Something went wrong") => {
  if (!e?.response) return i18n.t("No connection to the server");
  const d = e.response.data?.detail;
  if (typeof d === "string" && (i18n.language === "en" || i18n.exists(d))) return i18n.t(d);
  return i18n.t(fallback);
};

/** Great-circle distance in metres */
export const distanceM = (lat1, lon1, lat2, lon2) => {
  const R = 6371000, r = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
};
export const fmtDistance = (m) => (m < 1000 ? `${Math.round(m)} m` : `${num(m / 1000)} km`);
