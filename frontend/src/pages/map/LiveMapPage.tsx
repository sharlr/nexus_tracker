// NEXUS RAJAN TRACKER PRO — Live Map: real-time employee positions on OpenStreetMap
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { MapContainer, ZoomControl, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import { reportCurrentLocation } from "../../services/api";
import { useEmployeeFilter } from "../../store/directoryStore";
import EmployeeFilterBar from "../../components/EmployeeFilterBar";
import { Avatar, PageHeader } from "../../components/ui";
import { avatarColor, empCode, initials, relTime } from "../../lib/format";

// shortcut: live positions are polled every 15 s instead of pushed over a socket; add WebSockets if 15 s is too slow.
const POLL_MS = 15000;
const DEFAULT_CENTER: [number, number] = [11.5886, 43.1456];

type Row = {
  id: number; full_name: string; branch?: string; department?: string; territory?: string; supervisor_name?: string;
  latitude?: number; longitude?: number; battery_level?: number; gps_enabled?: boolean; network_type?: string;
  phone_model?: string; recorded_at?: string; shift_active?: boolean; checked_in_at?: string; duty_type?: string;
};

function liveStatus(r: Row): { tone: "green" | "amber" | "red" | "gray"; text: string } {
  if (!r.shift_active) return { tone: "gray", text: r.duty_type === "off" ? "Day off" : "Not checked in" };
  if (r.gps_enabled === false) return { tone: "red", text: "GPS off" };
  const stale = r.recorded_at && Date.now() - new Date(r.recorded_at).getTime() > 30 * 60000;
  if ((r.battery_level ?? 100) <= 20 || stale) return { tone: "amber", text: stale ? "No recent ping" : "Low battery" };
  return { tone: "green", text: "Active" };
}
const DOT = { green: "#28A745", amber: "#F5A623", red: "#E24C4C", gray: "#A0AAB4" };

const pinIcon = (r: Row) => {
  const st = liveStatus(r);
  const short = `${r.full_name.split(" ")[0]} ${(r.full_name.split(" ")[1] || "")[0] || ""}.`;
  return L.divIcon({
    className: "",
    iconSize: [80, 58], iconAnchor: [40, 46], popupAnchor: [0, -40],
    html: `<div style="display:flex;flex-direction:column;align-items:center;opacity:${st.tone === "gray" ? 0.55 : 1}">
      <div style="position:relative;width:34px;height:34px;border-radius:50%;background:${avatarColor(r.id)};color:#fff;font:600 12px system-ui;display:flex;align-items:center;justify-content:center;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35)">
        ${initials(r.full_name)}
        ${st.tone === "red" || st.tone === "amber" ? `<span style="position:absolute;top:-5px;right:-5px;width:14px;height:14px;border-radius:50%;background:${DOT[st.tone]};border:2px solid #fff;font:700 9px system-ui;line-height:10px;text-align:center">!</span>` : ""}
      </div>
      <div style="width:2px;height:6px;background:${avatarColor(r.id)}"></div>
      <div style="background:#fff;border:1px solid #D1D8DD;border-radius:3px;padding:0 4px;font:600 10px system-ui;color:#1F272E;white-space:nowrap">${short.replace(/</g, "&lt;")}</div>
    </div>`,
  });
};

/** Fits the map when the set of shown employees changes, not on every 15 s position update. */
function FitBounds({ points, fitKey }: { points: [number, number][]; fitKey: string }) {
  const map = useMap();
  useEffect(() => {
    if (points.length) map.fitBounds(L.latLngBounds(points).pad(0.2), { maxZoom: 15 });
  }, [fitKey]);
  return null;
}

export default function LiveMapPage() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { matchEmployee } = useEmployeeFilter();
  const [rows, setRows] = useState<Row[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [map, setMap] = useState<L.Map | null>(null);

  useEffect(() => {
    const load = () => reportCurrentLocation().then(r => setRows(r.data)).catch(() => {});
    load();
    const i = setInterval(load, POLL_MS);
    return () => clearInterval(i);
  }, []);

  const shown = useMemo(() => rows.filter(r => matchEmployee(r)), [rows, matchEmployee]);
  const located = shown.filter(r => r.latitude != null && r.longitude != null);
  const active = rows.filter(r => r.shift_active).length;
  const warnings = shown.filter(r => r.shift_active && liveStatus(r).tone === "red");

  const focus = (r: Row) => {
    setSelected(r.id);
    if (map && r.latitude != null && r.longitude != null) map.flyTo([Number(r.latitude), Number(r.longitude)], 16, { duration: 0.6 });
  };

  return (
    <div className="flex h-full flex-col">
      <PageHeader title={t("Live Map")}>
        <span className="inline-flex items-center gap-1.5 rounded-md border border-green-200 bg-green-50 px-2.5 py-1 text-xs font-medium text-green-700">
          <span className="h-1.5 w-1.5 rounded-full bg-green-500" />{t("{{n}} active · background GPS", { n: active })}
        </span>
        <button className="btn-outline" onClick={() => nav("/replay")}>{t("Route Replay")}</button>
        <button className="btn-primary" onClick={() => nav("/tasks?new=1")}>+ {t("New Task")}</button>
      </PageHeader>
      <EmployeeFilterBar shown={shown.length} total={rows.length} />

      <div className="flex min-h-0 flex-1">
        <div className="relative min-w-0 flex-1">
          <MapContainer zoomControl={false} center={DEFAULT_CENTER} zoom={13} className="h-full w-full" ref={setMap}>
            <ZoomControl position="topleft" zoomInTitle={t("Zoom in")} zoomOutTitle={t("Zoom out")} />
            <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <FitBounds points={located.map(r => [Number(r.latitude), Number(r.longitude)])} fitKey={located.map(r => r.id).join(",")} />
            {located.map(r => {
              const st = liveStatus(r);
              return (
                <Marker key={r.id} position={[Number(r.latitude), Number(r.longitude)]} icon={pinIcon(r)}
                  eventHandlers={{ click: () => setSelected(r.id) }}>
                  <Popup minWidth={230}>
                    <div className="text-ink">
                      <div className="mb-2 flex items-center gap-2">
                        <Avatar id={r.id} name={r.full_name} size={30} />
                        <div>
                          <div className="text-sm font-semibold">{r.full_name}</div>
                          <div className="text-[11px] text-muted">{empCode(r.id)} · {t("Field Employee")}</div>
                        </div>
                      </div>
                      <dl className="grid grid-cols-2 gap-y-0.5 text-xs">
                        <dt className="text-muted">{t("Battery")}</dt>
                        <dd className={`text-right font-semibold ${(r.battery_level ?? 100) <= 20 ? "text-red-600" : "text-green-600"}`}>{r.battery_level != null ? `${r.battery_level}%` : "—"}</dd>
                        <dt className="text-muted">{t("GPS")}</dt>
                        <dd className={`text-right font-semibold ${r.gps_enabled === false ? "text-red-600" : "text-green-600"}`}>{r.gps_enabled === false ? t("Off") : t("Background ✓")}</dd>
                        <dt className="text-muted">{t("Network")}</dt><dd className="text-right font-semibold">{r.network_type || "—"}</dd>
                        <dt className="text-muted">{t("Last move")}</dt><dd className="text-right font-semibold">{relTime(r.recorded_at)}</dd>
                        <dt className="text-muted">{t("Status")}</dt><dd className="text-right font-semibold" style={{ color: DOT[st.tone] }}>{t(st.text)}</dd>
                        <dt className="text-muted">{t("Supervisor")}</dt><dd className="text-right font-semibold text-brand">{r.supervisor_name || "—"}</dd>
                      </dl>
                      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                        <button className="btn-outline !py-1 text-xs" onClick={() => nav(`/replay?emp=${r.id}`)}>{t("Route")}</button>
                        <button className="btn-primary !py-1 text-xs" onClick={() => nav(`/tasks?new=1&emp=${r.id}`)}>{t("Assign Task")}</button>
                      </div>
                    </div>
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>
          {rows.length - shown.length > 0 && (
            <div className="pointer-events-none absolute bottom-3 left-3 z-[1000] rounded bg-gray-800/80 px-2 py-1 text-[11px] text-white">
              {t("{{n}} employees hidden by filter", { n: rows.length - shown.length })}
            </div>
          )}
        </div>

        <aside className="flex w-72 flex-shrink-0 flex-col border-l border-line bg-white">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <span className="text-sm font-semibold">{t("Field Employees")}</span>
            <span className="text-xs text-muted">{t("{{n}} active", { n: shown.filter(r => r.shift_active).length })}</span>
          </div>
          {warnings.map(w => (
            <div key={w.id} className="border-b border-red-100 bg-red-50 px-4 py-1.5 text-xs text-red-700">
              ⚠ {w.full_name} — {t("GPS off")} · {w.battery_level ?? "?"}%
            </div>
          ))}
          <ul className="flex-1 overflow-y-auto">
            {shown.map(r => {
              const st = liveStatus(r);
              return (
                <li key={r.id}>
                  <button onClick={() => focus(r)}
                    className={`flex w-full items-center gap-2.5 border-b border-[#EBEEF0] px-4 py-2 text-left hover:bg-canvas ${selected === r.id ? "bg-brand-light" : ""}`}>
                    <Avatar id={r.id} name={r.full_name} size={30} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{r.full_name}</div>
                      <div className="truncate text-[11px] text-muted">
                        <span className={(r.battery_level ?? 100) <= 20 ? "text-red-600" : "text-green-600"}>{r.battery_level != null ? `${r.battery_level}%` : "—"}</span>
                        {" · "}{r.network_type || "—"}{" · "}{r.gps_enabled === false ? t("GPS off") : st.text === "Not checked in" || st.text === "Day off" ? t(st.text) : t("GPS on")}
                      </div>
                    </div>
                    <span className="h-2 w-2 flex-shrink-0 rounded-full" style={{ background: DOT[st.tone] }} title={t(st.text)} />
                  </button>
                </li>
              );
            })}
            {!shown.length && <li className="px-4 py-8 text-center text-sm text-muted">{t("No employees match the filter.")}</li>}
          </ul>
        </aside>
      </div>
    </div>
  );
}
