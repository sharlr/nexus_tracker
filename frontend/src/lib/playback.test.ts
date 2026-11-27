// Run: node --experimental-strip-types src/lib/playback.test.ts
import assert from "node:assert/strict";
import { positionAt, toPoints } from "./playback.ts";

const at = (min: number, lat: number, lng: number, gps = true) =>
  ({ latitude: lat, longitude: lng, recorded_at: new Date(Date.UTC(2026, 10, 27, 5, min)).toISOString(), gps_enabled: gps });
const pts = toPoints([at(10, 2, 20), at(0, 0, 0), at(5, 1, 10), at(7, 9, 9, false), at(15, 2, 15)]); // unsorted, one GPS-off ping
assert.equal(pts.length, 4);
const t0 = pts[0].t, min = 60000;

assert.deepEqual(positionAt(pts, t0 - min), { lat: 0, lng: 0, t: t0, i: 0, east: true });   // before start: clamp to start
const mid = positionAt(pts, t0 + 2.5 * min);                                                // halfway along the first segment
assert.equal(mid.lat, 0.5); assert.equal(mid.lng, 5); assert.equal(mid.i, 0); assert.equal(mid.east, true);
const back = positionAt(pts, t0 + 12.5 * min);                                              // heading west on the last segment
assert.equal(back.lng, 17.5); assert.equal(back.east, false);
const end = positionAt(pts, t0 + 99 * min);                                                 // after end: clamp to end
assert.equal(end.lng, 15); assert.equal(end.i, 3);
assert.equal(positionAt([], t0).i, -1);

console.log("playback: all checks passed");
