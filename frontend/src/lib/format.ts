// Small display helpers shared by every admin page. Dates, numbers and words follow the UI language.
import i18n from "../i18n";

const loc = () => (i18n.language === "fr" ? "fr-FR" : i18n.language === "it" ? "it-IT" : "en-GB");
const t = (key: string, opts?: Record<string, unknown>) => i18n.t(key, opts);
export const num = (v: number, digits = 1) => v.toLocaleString(loc(), { minimumFractionDigits: digits, maximumFractionDigits: digits });
const PALETTE = ["#2490EF", "#28A745", "#7B61FF", "#E24C4C", "#F5A623", "#13A8A8", "#D9488F", "#5B6B7A"];

export const initials = (name?: string | null) =>
  (name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join("").toUpperCase();

export const avatarColor = (id: number | string) => PALETTE[Math.abs(Number(id) || 0) % PALETTE.length];

/** Display code in the guide's EMP-0042 style, derived from the user id. */
export const empCode = (id: number) => `EMP-${String(id).padStart(4, "0")}`;
export const custCode = (id: number) => `CUST-${String(id).padStart(3, "0")}`;
export const taskCode = (t: { id: number; created_at?: string }) =>
  `TASK-${t.created_at ? new Date(t.created_at).getFullYear() : new Date().getFullYear()}-${String(t.id).padStart(4, "0")}`;

export const toISODate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const todayISO = () => toISODate(new Date());
export const daysAgoISO = (n: number) => toISODate(new Date(Date.now() - n * 86400000));

export const fmtTime = (s?: string | null) =>
  s ? new Date(s).toLocaleTimeString(loc(), { hour: "2-digit", minute: "2-digit", hour12: false }) : "—";

export const fmtDate = (s?: string | null) =>
  s ? new Date(s.length === 10 ? s + "T00:00:00" : s).toLocaleDateString(loc(), { day: "numeric", month: "short", year: "numeric" }) : "—";
/** Day + month without the year ("27 Nov" / "27 nov.") */
export const fmtDayMonth = (s?: string | null) =>
  s ? new Date(s.length === 10 ? s + "T00:00:00" : s).toLocaleDateString(loc(), { day: "numeric", month: "short" }) : "—";
export const fmtMonthYear = (d: Date) => d.toLocaleDateString(loc(), { month: "long", year: "numeric" });
/** Monday-first short weekday names in the UI language */
export const weekdayNames = () => Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(loc(), { weekday: "short" }));

export const fmtDateTime = (s?: string | null) => (s ? `${fmtDate(s)} ${fmtTime(s)}` : "—");

/** 382 → "6h 22m" */
export const fmtDuration = (minutes?: number | string | null) => {
  const m = Math.max(0, Math.round(Number(minutes) || 0));
  return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m` : `${m}m`;
};

export const relTime = (s?: string | null) => {
  if (!s) return t("never");
  const mins = Math.round((Date.now() - new Date(s).getTime()) / 60000);
  if (mins < 1) return t("just now");
  if (mins < 60) return t("{{n}} min ago", { n: mins });
  const h = Math.round(mins / 60);
  if (h < 24) return t("{{n}}h ago", { n: h });
  return fmtDate(s);
};

/** "Today 09:45", "Yesterday 11:02" or a date */
export const dayTime = (s?: string | null) => {
  if (!s) return "—";
  const d = new Date(s);
  const today = todayISO();
  const iso = toISODate(d);
  if (iso === today) return t("{{time}} today", { time: fmtTime(s) });
  if (iso === daysAgoISO(1)) return t("{{time}} yesterday", { time: fmtTime(s) });
  return fmtDateTime(s);
};

export const km = (v?: number | string | null) => `${num(Number(v) || 0)} km`;

const ROLE_LABELS: Record<string, string> = { field_employee: "Field Employee", admin: "Admin", manager: "Manager", hr: "HR", supervisor: "Supervisor", customer: "Customer", superadmin: "Super-admin" };
export const roleLabel = (r?: string | null) => (r && ROLE_LABELS[r] ? t(ROLE_LABELS[r]) : r || "");

/** Error text for a toast. Server messages are English; known ones are translated, unknown ones fall back. */
export const errMsg = (e: any, fallback = "Something went wrong") => {
  const d = e?.response?.data?.detail;
  if (typeof d === "string") return i18n.exists(d) || i18n.language === "en" ? t(d) : t(fallback);
  if (Array.isArray(d) && d[0]?.msg) return i18n.language === "en" ? d[0].msg : t(fallback);
  return t(fallback);
};
