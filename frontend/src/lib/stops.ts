// Turns a day of GPS pings + client visits into the numbered stop list shown in Route Replay.
import { distanceM } from "./geo.ts";

export type Ping = { latitude: number | string; longitude: number | string; battery_level?: number | null;
  gps_enabled?: boolean | null; network_type?: string | null; recorded_at: string };
export type Visit = { id: number; client: string; checked_in_at: string; checked_out_at?: string | null;
  latitude?: number | string | null; longitude?: number | string | null; rating?: number | null };
export type Stop = { kind: "start" | "stop" | "visit" | "end"; at: string; until?: string; lat: number; lng: number;
  battery?: number | null; network?: string | null; gps?: boolean | null; visit?: Visit; minutes?: number; label?: string };

const STOP_RADIUS_M = 75;   // pings within this distance of the first one belong to the same stop
const STOP_MIN_MINUTES = 8; // shorter pauses (traffic lights, parking) are not stops

const mins = (a: string, b: string) => (new Date(b).getTime() - new Date(a).getTime()) / 60000;

export function detectStops(pings: Ping[], visits: Visit[], live: boolean): Stop[] {
  const pts = pings.map(p => ({ ...p, lat: Number(p.latitude), lng: Number(p.longitude) }))
    .filter(p => p.gps_enabled !== false && Number.isFinite(p.lat) && Number.isFinite(p.lng));
  const stops: Stop[] = [];
  if (!pts.length) {
    return visits.filter(v => v.latitude != null).map(v => visitStop(v));
  }
  const telemetry = (p: (typeof pts)[number]) => ({ battery: p.battery_level, network: p.network_type, gps: p.gps_enabled });

  stops.push({ kind: "start", at: pts[0].recorded_at, lat: pts[0].lat, lng: pts[0].lng, ...telemetry(pts[0]) });

  let i = 0;
  while (i < pts.length) {
    let j = i;
    while (j + 1 < pts.length && distanceM([pts[i].lat, pts[i].lng], [pts[j + 1].lat, pts[j + 1].lng]) <= STOP_RADIUS_M) j++;
    const duration = mins(pts[i].recorded_at, pts[j].recorded_at);
    if (i > 0 && j < pts.length - 1 && duration >= STOP_MIN_MINUTES) {
      stops.push({ kind: "stop", at: pts[i].recorded_at, until: pts[j].recorded_at, lat: pts[i].lat, lng: pts[i].lng,
                   minutes: Math.round(duration), ...telemetry(pts[i]) });
    }
    i = j + 1;
  }

  // Attach visits to the stop they happened at; visits with no matching stop get their own entry.
  for (const v of visits) {
    const vIn = new Date(v.checked_in_at).getTime();
    const host = stops.find(s => s.kind === "stop" &&
      vIn >= new Date(s.at).getTime() - 5 * 60000 && vIn <= new Date(s.until || s.at).getTime());
    if (host) Object.assign(host, { kind: "visit", visit: v, minutes: visitMinutes(v) ?? host.minutes });
    else if (v.latitude != null && v.longitude != null) stops.push(visitStop(v, pingNear(pts, v.checked_in_at)));
  }

  const last = pts[pts.length - 1];
  if (pts.length > 1) stops.push({ kind: "end", at: last.recorded_at, lat: last.lat, lng: last.lng, label: live ? "Now" : "End", ...telemetry(last) });
  return stops.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime() || (a.kind === "start" ? -1 : 1));
}

function visitMinutes(v: Visit) {
  return v.checked_out_at ? Math.round(mins(v.checked_in_at, v.checked_out_at)) : undefined;
}

function visitStop(v: Visit, p?: Ping): Stop {
  return { kind: "visit", at: v.checked_in_at, until: v.checked_out_at || undefined, lat: Number(v.latitude), lng: Number(v.longitude),
           visit: v, minutes: visitMinutes(v), battery: p?.battery_level, network: p?.network_type, gps: p?.gps_enabled };
}

function pingNear(pts: Ping[], at: string) {
  const t = new Date(at).getTime();
  return pts.reduce<Ping | undefined>((best, p) =>
    !best || Math.abs(new Date(p.recorded_at).getTime() - t) < Math.abs(new Date(best.recorded_at).getTime() - t) ? p : best, undefined);
}
