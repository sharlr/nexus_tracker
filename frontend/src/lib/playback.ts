// Route Replay playback: where was the employee at time t (interpolated between GPS pings)?
export type Pt = { t: number; lat: number; lng: number };

export function toPoints(pings: { latitude: number | string; longitude: number | string; recorded_at: string; gps_enabled?: boolean | null }[]): Pt[] {
  return pings
    .filter(p => p.gps_enabled !== false)
    .map(p => ({ t: new Date(p.recorded_at).getTime(), lat: Number(p.latitude), lng: Number(p.longitude) }))
    .filter(p => Number.isFinite(p.t) && Number.isFinite(p.lat) && Number.isFinite(p.lng))
    .sort((a, b) => a.t - b.t);
}

/** Position at time t, clamped to the route. `i` = index of the last ping at or before t; `east` = walking towards higher longitude. */
export function positionAt(pts: Pt[], t: number): { lat: number; lng: number; i: number; east: boolean } {
  if (!pts.length) return { lat: 0, lng: 0, i: -1, east: true };
  if (t <= pts[0].t) return { ...pts[0], i: 0, east: heading(pts, 0) };
  const last = pts.length - 1;
  if (t >= pts[last].t) return { ...pts[last], i: last, east: heading(pts, last - 1) };
  let lo = 0, hi = last;             // binary search: pts[lo].t <= t < pts[hi].t
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (pts[mid].t <= t) lo = mid; else hi = mid;
  }
  const a = pts[lo], b = pts[hi];
  const f = b.t === a.t ? 0 : (t - a.t) / (b.t - a.t);
  return { lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f, i: lo, east: heading(pts, lo) };
}

/** Direction of travel from segment i, looking ahead past stationary pings so the icon doesn't flip while standing still. */
function heading(pts: Pt[], i: number): boolean {
  for (let j = Math.max(i, 0); j < pts.length - 1; j++) {
    const d = pts[j + 1].lng - pts[j].lng;
    if (Math.abs(d) > 1e-5) return d > 0;
  }
  for (let j = Math.min(i, pts.length - 1); j > 0; j--) {
    const d = pts[j].lng - pts[j - 1].lng;
    if (Math.abs(d) > 1e-5) return d > 0;
  }
  return true;
}
