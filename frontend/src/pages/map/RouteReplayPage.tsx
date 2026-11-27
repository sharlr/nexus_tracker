// NEXUS RAJAN TRACKER PRO — Route Replay: an employee's full day on the map with stop-by-stop telemetry
// and an animated walker that replays the route from start to end.
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router-dom";
import { MapContainer, ZoomControl, TileLayer, Polyline, Marker, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";
import toast from "react-hot-toast";
import { getRoute } from "../../services/api";
import { useEmployeeFilter } from "../../store/directoryStore";
import { PageHeader, Empty } from "../../components/ui";
import { detectStops, type Stop } from "../../lib/stops";
import { positionAt, toPoints, type Pt } from "../../lib/playback";
import { downloadCSV, exportPDF } from "../../lib/export";
import { empCode, fmtDuration, fmtTime, km, todayISO, errMsg, fmtDate } from "../../lib/format";

const COLORS = { start: "#28A745", end: "#28A745", visit: "#F5A623", stop: "#2490EF" };
const PLAY_SECONDS = 40;            // the whole day plays in ~40 s at 1×
const SPEEDS = [0.5, 1, 2, 4];
const STOP_KIND = { start: "Start", stop: "Stop", visit: "Visit", end: "End" } as const;
const WALKER = {
  female: { emoji: "🚶‍♀️", color: "#D9488F" },
  male: { emoji: "🚶‍♂️", color: "#2490EF" },
  unknown: { emoji: "🚶", color: "#5B6B7A" },
};

const stopIcon = (s: Stop, n: number) => L.divIcon({
  className: "", iconSize: [24, 24], iconAnchor: [12, 12],
  html: `<div style="width:22px;height:22px;border-radius:50%;background:${COLORS[s.kind]};color:#fff;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.4);font:700 10px system-ui;display:flex;align-items:center;justify-content:center">${s.kind === "start" ? "S" : s.kind === "end" ? "●" : n}</div>`,
});

const walkerIcon = (gender: string | null | undefined, name: string) => {
  const w = WALKER[gender === "female" || gender === "male" ? gender : "unknown"];
  const label = name.split(" ")[0].replace(/</g, "&lt;");
  return L.divIcon({
    className: "", iconSize: [64, 64], iconAnchor: [32, 52],
    html: `<div style="display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))">
      <div style="width:42px;height:42px;border-radius:50%;background:#fff;border:3px solid ${w.color};display:flex;align-items:center;justify-content:center">
        <span class="walker-flip" style="display:inline-block"><span class="walker-body" style="display:inline-block;font-size:26px;line-height:1">${w.emoji}</span></span>
      </div>
      <div style="margin-top:2px;background:${w.color};color:#fff;border-radius:8px;padding:0 6px;font:600 10px system-ui;white-space:nowrap">${label}</div>
    </div>`,
  });
};

function Fit({ points, k }: { points: [number, number][]; k: string }) {
  const map = useMap();
  useEffect(() => { if (points.length) map.fitBounds(L.latLngBounds(points).pad(0.15)); }, [k]);
  return null;
}

export default function RouteReplayPage() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const { employees } = useEmployeeFilter();
  const field = employees.filter(e => e.role === "field_employee" && e.is_active);
  const [empId, setEmpId] = useState(params.get("emp") || "");
  const [day, setDay] = useState(params.get("date") || todayISO());
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState<number | null>(null);

  // Playback state: time lives in a ref (updated every frame); `cursor` is a throttled copy for the UI
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [cursor, setCursor] = useState<number | null>(null);
  const [map, setMap] = useState<L.Map | null>(null);
  const tRef = useRef(0);
  const markerRef = useRef<L.Marker | null>(null);
  const trailRef = useRef<L.Polyline | null>(null);
  const lastUi = useRef(0);

  const load = (id = empId, d = day) => {
    if (!id) return;
    setLoading(true);
    setPlaying(false);
    setParams({ emp: id, date: d }, { replace: true });
    getRoute(Number(id), d).then(r => { setData({ ...r.data, loadedAt: Date.now(), empId: id }); setActive(null); setCursor(null); })
      .catch(e => toast.error(errMsg(e, "Could not load route")))
      .finally(() => setLoading(false));
  };

  useEffect(() => { if (empId) load(); }, []);
  useEffect(() => { if (!empId && field.length) setEmpId(String(field[0].id)); }, [field.length]);

  const emp = employees.find(e => String(e.id) === String(data?.empId ?? empId));
  const live = day === todayISO() && !!data?.shift?.is_active;
  const stops = useMemo(() => data ? detectStops(data.pings, data.visits, live) : [], [data, live]);
  const pts: Pt[] = useMemo(() => data ? toPoints(data.pings) : [], [data]);
  const line = useMemo(() => pts.map(p => [p.lat, p.lng] as [number, number]), [pts]);
  const shift = data?.shift;
  const workMinutes = shift ? (shift.is_active ? (data.loadedAt - new Date(shift.checked_in_at).getTime()) / 60000 : shift.total_minutes) : 0;
  const numbered = stops.map((s, i) => ({ s, n: i + 1 }));
  const canPlay = pts.length > 1;
  const span = canPlay ? pts[pts.length - 1].t - pts[0].t : 0;
  const icon = useMemo(() => walkerIcon(emp?.gender, emp?.full_name || "Employee"), [emp?.gender, emp?.full_name]);

  /** Move the walker and the travelled trail to time t (no React re-render except the throttled clock). */
  const draw = (t: number, forceUi = false) => {
    tRef.current = t;
    const pos = positionAt(pts, t);
    markerRef.current?.setLatLng([pos.lat, pos.lng]);
    trailRef.current?.setLatLngs([...line.slice(0, pos.i + 1), [pos.lat, pos.lng]]);
    const flip = markerRef.current?.getElement()?.querySelector<HTMLElement>(".walker-flip");
    if (flip) flip.style.transform = pos.east ? "scaleX(-1)" : "none"; // the walking emoji faces left
    if (map && playing && !map.getBounds().pad(-0.1).contains([pos.lat, pos.lng])) map.panTo([pos.lat, pos.lng], { animate: true });
    const now = performance.now();
    if (forceUi || now - lastUi.current > 200) { lastUi.current = now; setCursor(t); }
  };

  // New route → park the walker at the start
  useEffect(() => { if (canPlay) draw(pts[0].t, true); }, [pts]);

  // Animation loop
  useEffect(() => {
    if (!playing || !canPlay) return;
    markerRef.current?.getElement()?.classList.add("walking");
    let raf = 0, prev = performance.now();
    const step = (now: number) => {
      const next = tRef.current + (now - prev) * (span / (PLAY_SECONDS * 1000)) * speed;
      prev = now;
      if (next >= pts[pts.length - 1].t) { draw(pts[pts.length - 1].t, true); setPlaying(false); return; }
      draw(next);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); markerRef.current?.getElement()?.classList.remove("walking"); };
  }, [playing, speed, pts]);

  const togglePlay = () => {
    if (!canPlay) return;
    if (!playing && tRef.current >= pts[pts.length - 1].t) draw(pts[0].t, true); // replay from the start
    setPlaying(p => !p);
  };

  // Where is the walker right now? (for the overlay + stop highlight)
  const cur = cursor ?? (canPlay ? pts[0].t : 0);
  const atVisit = data?.visits?.find((v: any) => cur >= new Date(v.checked_in_at).getTime() && cur <= new Date(v.checked_out_at || v.checked_in_at).getTime() + 60000);
  const currentStop = cursor != null ? numbered.filter(({ s }) => new Date(s.at).getTime() <= cur).pop()?.n : undefined;

  const csv = () => downloadCSV(`route_${emp?.full_name || empId}_${day}.csv`, stops, [
    { label: "#", value: s => stops.indexOf(s) + 1 },
    { label: t("Type"), value: s => t(STOP_KIND[s.kind]) },
    { label: t("Time"), value: s => fmtTime(s.at) },
    { label: t("Until"), value: s => s.until ? fmtTime(s.until) : "" },
    { label: t("Client"), value: s => s.visit?.client || "" },
    { label: t("Minutes"), value: s => s.minutes ?? "" },
    { label: t("Battery %"), value: s => s.battery ?? "" },
    { label: t("Network"), value: s => s.network || "" },
    { label: t("Latitude"), value: s => s.lat.toFixed(6) },
    { label: t("Longitude"), value: s => s.lng.toFixed(6) },
  ]);

  return (
    <div className="flex h-full flex-col">
      <PageHeader title={t("Route Replay")} sub={emp && data ? `${emp.full_name} · ${fmtDate(day)}` : undefined}>
        <button className="btn-outline" onClick={exportPDF} disabled={!data}>↓ PDF</button>
        <button className="btn-outline" onClick={csv} disabled={!stops.length}>↓ CSV</button>
        <button className="btn-outline" onClick={() => nav("/map")}>{t("Live Map")}</button>
      </PageHeader>

      <form className="no-print flex flex-wrap items-center gap-2 border-b border-line bg-white px-6 py-2"
        onSubmit={e => { e.preventDefault(); load(); }}>
        <select aria-label={t("Employee")} className="input !w-64" value={empId} onChange={e => setEmpId(e.target.value)}>
          <option value="">{t("Select employee…")}</option>
          {field.map(e => <option key={e.id} value={e.id}>{e.full_name} ({empCode(e.id)})</option>)}
        </select>
        <input aria-label={t("Date")} type="date" className="input !w-40" value={day} max={todayISO()} onChange={e => setDay(e.target.value)} />
        <button className="btn-primary" disabled={!empId || loading}>{loading ? t("Loading…") : t("Load Route")}</button>

        <div className="ml-1 flex items-center gap-2 border-l border-line pl-3">
          <button type="button" onClick={togglePlay} disabled={!canPlay}
            className="btn !rounded-full bg-green-600 text-white hover:bg-green-700"
            aria-label={playing ? t("Pause replay") : t("Play replay")} title={canPlay ? t("Replay the route") : t("Load a route with GPS data first")}>
            {playing ? `❚❚ ${t("Pause")}` : cursor != null && cursor >= (pts[pts.length - 1]?.t ?? 0) ? `↻ ${t("Replay")}` : `▶ ${t("Play")}`}
          </button>
          <select aria-label={t("Playback speed")} className="input !w-20 !py-1" value={speed} onChange={e => setSpeed(Number(e.target.value))} disabled={!canPlay}>
            {SPEEDS.map(s => <option key={s} value={s}>{s}×</option>)}
          </select>
          <input type="range" aria-label={t("Replay position")} className="w-48 accent-green-600" disabled={!canPlay}
            min={pts[0]?.t ?? 0} max={pts[pts.length - 1]?.t ?? 1} step={1000} value={cur}
            onChange={e => draw(Number(e.target.value), true)} />
          <span className="w-12 text-sm font-semibold tabular-nums text-ink">{canPlay ? fmtTime(new Date(cur).toISOString()) : "--:--"}</span>
        </div>
      </form>

      <div className="grid grid-cols-2 divide-x divide-line border-b border-line bg-white md:grid-cols-4">
        <div className="px-5 py-2.5"><div className="text-[11px] font-semibold uppercase text-muted">{t("Shift start")}</div>
          <div className="text-xl font-semibold">{shift ? fmtTime(shift.checked_in_at) : "—"}</div></div>
        <div className="px-5 py-2.5"><div className="text-[11px] font-semibold uppercase text-muted">{t("Shift end")}</div>
          <div className={`text-xl font-semibold ${shift?.is_active ? "text-green-600" : ""}`}>{shift ? (shift.is_active ? t("Active") : shift.checked_out_at ? fmtTime(shift.checked_out_at) : t("No check-out")) : "—"}</div></div>
        <div className="px-5 py-2.5"><div className="text-[11px] font-semibold uppercase text-muted">{t("Total distance")}</div>
          <div className="text-xl font-semibold">{data ? km(data.total_km) : "—"}</div></div>
        <div className="px-5 py-2.5"><div className="text-[11px] font-semibold uppercase text-muted">{t("Working time")}</div>
          <div className="text-xl font-semibold">{shift ? fmtDuration(workMinutes) : "—"}</div></div>
      </div>

      <div className="flex min-h-0 flex-1">
        <div className="relative min-w-0 flex-1">
          <MapContainer zoomControl={false} center={[11.5886, 43.1456]} zoom={13} className="h-full w-full" ref={setMap}>
            <ZoomControl position="topleft" zoomInTitle={t("Zoom in")} zoomOutTitle={t("Zoom out")} />
            <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            {line.length > 1 && <Polyline positions={line} pathOptions={{ color: "#2490EF", weight: 4, opacity: cursor != null ? 0.35 : 0.85 }} />}
            {canPlay && <Polyline ref={trailRef} positions={[]} pathOptions={{ color: "#1A5FB4", weight: 5, opacity: 0.95 }} />}
            {numbered.map(({ s, n }) => (
              <Marker key={n} position={[s.lat, s.lng]} icon={stopIcon(s, n)} eventHandlers={{ click: () => setActive(n) }}
                zIndexOffset={s.kind === "visit" ? 500 : 0}>
                <Tooltip direction="right" offset={[10, 0]} permanent={s.kind !== "stop"}>
                  <span className="text-[11px] font-semibold">
                    {s.kind === "start" ? `${t("Start")} ${fmtTime(s.at)}` : s.kind === "end" ? `${t(s.label || "End")} ${fmtTime(s.at)}` : s.visit ? s.visit.client : `${t("Stop")} ${fmtTime(s.at)}`}
                  </span>
                </Tooltip>
              </Marker>
            ))}
            {canPlay && <Marker key={`walker-${data?.loadedAt}`} ref={markerRef} position={line[0]} icon={icon} zIndexOffset={2000} />}
            <Fit points={line.length ? line : stops.map(s => [s.lat, s.lng] as [number, number])} k={`${empId}-${day}-${data?.loadedAt}`} />
          </MapContainer>

          {canPlay && cursor != null && (
            <div className="pointer-events-none absolute left-14 top-3 z-[1000] rounded-md border border-line bg-white/95 px-3 py-1.5 text-xs shadow">
              <span className="font-semibold">{emp?.full_name}</span>{" · "}<span className="tabular-nums">{fmtTime(new Date(cur).toISOString())}</span>
              {" · "}{atVisit ? <span className="font-medium text-amber-700">{t("At {{client}}", { client: atVisit.client })}</span> : cur >= pts[pts.length - 1].t ? <span className="text-green-700">{t("Arrived — end of route")}</span> : cur <= pts[0].t ? t("Starting point") : t("On the move")}
              <div className="mt-1 h-1 w-56 rounded bg-gray-200"><div className="h-1 rounded bg-green-600" style={{ width: `${span ? ((cur - pts[0].t) / span) * 100 : 0}%` }} /></div>
            </div>
          )}
          {data && !line.length && !stops.length && (
            <div className="absolute inset-0 z-[1000] flex items-center justify-center bg-white/70">
              <div className="card px-6 py-4 text-sm text-muted">{t("No GPS data for {{name}} on {{date}}.", { name: emp?.full_name, date: fmtDate(day) })}</div>
            </div>
          )}
        </div>

        <aside className="flex w-72 flex-shrink-0 flex-col border-l border-line bg-white print:w-full">
          <div className="border-b border-line px-4 py-2.5 text-xs font-semibold uppercase text-muted">
            {t("{{stops}} stops · {{visits}} visits", { stops: stops.length, visits: stops.filter(s => s.kind === "visit").length })}
          </div>
          <ol className="flex-1 overflow-y-auto">
            {numbered.map(({ s, n }) => (
              <li key={n} onClick={() => { setActive(n); if (canPlay) draw(new Date(s.at).getTime(), true); }}
                className={`flex cursor-pointer gap-2.5 border-b border-[#EBEEF0] px-4 py-2 ${s.kind === "visit" ? "bg-amber-50/70" : ""} ${active === n || currentStop === n ? "ring-1 ring-inset ring-brand" : ""}`}>
                <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ background: COLORS[s.kind] }}>
                  {s.kind === "start" ? "S" : s.kind === "end" ? "●" : n}
                </span>
                <div className="min-w-0 text-xs">
                  <div className="font-semibold text-ink">{fmtTime(s.at)}{s.until && s.kind !== "start" ? `–${fmtTime(s.until)}` : ""}
                    {s.kind === "end" && <span className="ml-1 text-green-600">{t(s.label || "End")}</span>}</div>
                  <div className="text-muted">
                    {s.kind === "start" ? `${t("Start")} · ` : ""}{s.battery != null ? `${Math.round(s.battery)}%` : "—"} · {s.network || "—"}{s.gps === false ? ` · ${t("GPS off")}` : s.kind === "start" || s.kind === "end" ? ` · ${t("GPS on")}` : ""}
                  </div>
                  {s.visit && (
                    <span className="mt-0.5 inline-block rounded border border-amber-300 bg-amber-100 px-1.5 text-[11px] text-amber-800">
                      {s.visit.client}{s.minutes != null ? ` — ${s.minutes}m` : ` — ${t("in progress")}`}{s.visit.rating ? ` · ${"★".repeat(s.visit.rating)}` : ""}
                    </span>
                  )}
                  {s.kind === "stop" && s.minutes != null && <div className="text-muted">{t("Stopped {{n}}m", { n: s.minutes })}</div>}
                </div>
              </li>
            ))}
          </ol>
          {!data && <Empty>{t("Select an employee and date, then Load Route.")}</Empty>}
        </aside>
      </div>
    </div>
  );
}
