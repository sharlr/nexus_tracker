// Background GPS: records a ping every 10 m of movement (or at least every 2 min) while the employee is
// inside today's duty window OR checked in. Runs as an Android foreground service, so it keeps going
// when the app is closed. Pings without network are queued (core/offlineQueue) and uploaded later.
import * as TaskManager from "expo-task-manager";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";
import { enqueue, flush } from "../core/offlineQueue";
import { telemetry } from "../core/device";
import { KEYS } from "../core/session";
import i18n from "../core/i18n";

export const GPS_TASK = "TRACKER_BACKGROUND_GPS";

/** Inside duty hours today (local phone time), including the grace period after the end time. */
export function inDutyWindow(duty, now = new Date()) {
  if (!duty || duty.duty_type === "off" || !duty.start_time || !duty.end_time) return false;
  const [sh, sm] = duty.start_time.split(":").map(Number);
  const [eh, em] = duty.end_time.split(":").map(Number);
  const start = new Date(now); start.setHours(sh, sm, 0, 0);
  const end = new Date(now); end.setHours(eh, em + (duty.grace_after_min ?? 30), 0, 0);
  return now >= start && now <= end;
}

export async function shouldTrack() {
  const [[, dutyRaw], [, shift]] = await AsyncStorage.multiGet([KEYS.duty, KEYS.shift]);
  let duty = null;
  try { duty = dutyRaw ? JSON.parse(dutyRaw) : null; } catch { /* corrupt cache: ignore */ }
  // the cached duty belongs to the day it was fetched
  if (duty && duty.for_date && duty.for_date !== new Date().toDateString()) duty = null;
  return shift === "1" || inDutyWindow(duty);
}

async function postPing(ping) {
  const [[, site], [, slug], [, token]] = await AsyncStorage.multiGet([KEYS.site, KEYS.slug, KEYS.token]);
  if (!site || !token) throw new Error("not signed in");
  await axios.post(`${site}/api/v1/checkin/ping`, ping, {
    headers: { Authorization: `Bearer ${token}`, "X-Tenant-Slug": slug || "" }, timeout: 15000,
  });
}

TaskManager.defineTask(GPS_TASK, async ({ data, error }) => {
  if (error || !data?.locations?.length) return;
  if (!(await shouldTrack())) return;
  const extra = await telemetry().catch(() => ({}));
  for (const loc of data.locations) {
    const { latitude, longitude, accuracy, altitude, speed } = loc.coords;
    const ping = { latitude, longitude, accuracy, altitude, speed: speed != null ? Math.max(0, speed * 3.6) : null,
                   ...extra, gps_enabled: true, recorded_at: new Date(loc.timestamp).toISOString() };
    try {
      await postPing(ping);
    } catch {
      await enqueue(ping);
    }
  }
  flush(postPing).catch(() => {});
});

export async function startTracking() {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== "granted") return "denied";
  const bg = await Location.requestBackgroundPermissionsAsync();
  if (bg.status !== "granted") return "foreground_only";
  const running = await Location.hasStartedLocationUpdatesAsync(GPS_TASK).catch(() => false);
  if (!running) {
    await Location.startLocationUpdatesAsync(GPS_TASK, {
      accuracy: Location.Accuracy.High,
      distanceInterval: 10,
      timeInterval: 120000,
      deferredUpdatesInterval: 60000,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: "Tracker",
        notificationBody: i18n.t("GPS tracking during duty hours"),
        notificationColor: "#2490EF",
        killServiceOnDestroy: false,
      },
    });
  }
  return "running";
}

export async function stopTracking() {
  const running = await Location.hasStartedLocationUpdatesAsync(GPS_TASK).catch(() => false);
  if (running) await Location.stopLocationUpdatesAsync(GPS_TASK);
}

export const isTracking = () => Location.hasStartedLocationUpdatesAsync(GPS_TASK).catch(() => false);

/** Upload whatever is queued, using the foreground app's connection. */
export const flushQueue = () => flush(postPing);
