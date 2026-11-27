// Run: node --experimental-strip-types src/lib/stops.test.ts
import assert from "node:assert/strict";
import { detectStops, type Ping } from "./stops.ts";

const t = (m: number) => new Date(Date.UTC(2026, 10, 27, 5, 0) + m * 60000).toISOString();
const at = (m: number, lat: number, lng: number): Ping => ({ latitude: lat, longitude: lng, recorded_at: t(m), battery_level: 90 - m / 10, network_type: "4G" });

// office → drive → 20 min at client A (visit logged) → drive → 4 min pause (not a stop) → drive → end
const pings: Ping[] = [
  at(0, 11.5950, 43.1460),
  at(3, 11.5930, 43.1480), at(6, 11.5910, 43.1500),
  ...[9, 14, 19, 24, 29].map(m => at(m, 11.5900, 43.1520 + (m % 2) * 0.0002)), // stationary ~20 min (within 75 m)
  at(32, 11.5880, 43.1550), at(35, 11.5860, 43.1580),
  at(37, 11.5850, 43.1600), at(39, 11.5850, 43.1601),                         // 2 min pause: ignored
  at(42, 11.5830, 43.1630), at(45, 11.5810, 43.1660),
];
const visits = [
  { id: 1, client: "Client A", checked_in_at: t(10), checked_out_at: t(28), latitude: 11.59, longitude: 43.152 },
  { id: 2, client: "Client B (no pings there)", checked_in_at: t(50), checked_out_at: t(70), latitude: 11.57, longitude: 43.17 },
];

const stops = detectStops(pings, visits, false);
assert.deepEqual(stops.map(s => s.kind), ["start", "visit", "end", "visit"]);
assert.equal(stops[1].visit?.client, "Client A");
assert.equal(stops[1].minutes, 18);
assert.equal(stops[2].label, "End");
assert.equal(stops[3].visit?.client, "Client B (no pings there)");

// live day: last point is "Now"; GPS-off pings are ignored for positions
const live = detectStops([...pings, { ...at(46, 0, 0), gps_enabled: false }], [], true);
assert.equal(live[live.length - 1].label, "Now");
assert.equal(live.filter(s => s.kind === "stop").length, 1);

// no pings: visits alone still show
assert.deepEqual(detectStops([], visits, false).map(s => s.kind), ["visit", "visit"]);

console.log("stops: all checks passed");
