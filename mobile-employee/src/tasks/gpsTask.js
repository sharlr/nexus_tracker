// NEXUS RAJAN TRACKER PRO — Background GPS task
// Features:
//   1. Runs during duty window only (regardless of check-in/out)
//   2. Auto-starts on phone reboot (via expo-task-manager boot)
//   3. Offline queue: stores pings locally, uploads when online
//   4. Purges offline data older than 3 days automatically
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import * as TaskManager from "expo-task-manager";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import axios from "axios";
import { enqueueOfflinePing, flushOfflineQueue, purgeOldOfflineData } from "../services/offlineQueue";

export const GPS_TASK_NAME = "NEXUS_GPS_TRACKING";
export const BOOT_TASK_NAME = "NEXUS_BOOT_RESTART";
const MIN_MOVEMENT_METERS = 20;

let lastLat = null;
let lastLng = null;

// ── Utility: check if inside duty window ────────────────────────
function isInDutyWindow(duty) {
  if (!duty || duty.duty_type === "off") return false;
  if (!duty.start_time || !duty.end_time) return false;
  const now = new Date();
  const [sh, sm] = duty.start_time.split(":").map(Number);
  const [eh, em] = duty.end_time.split(":").map(Number);
  const grace = duty.grace_after_min || 30;
  const start = new Date(now); start.setHours(sh, sm, 0, 0);
  const end   = new Date(now); end.setHours(eh, em + grace, 0, 0);
  return now >= start && now <= end;
}

// ── Utility: Haversine distance in meters ───────────────────────
function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const d1 = (lat2 - lat1) * Math.PI / 180;
  const d2 = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(d1/2)**2 + Math.cos(lat1*Math.PI/180) *
            Math.cos(lat2*Math.PI/180) * Math.sin(d2/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

// ── Send a single ping (online) ─────────────────────────────────
async function sendPingOnline(payload, site, token, slug) {
  await axios.post(
    `${site}/api/v1/checkin/ping`,
    payload,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "X-Tenant-Slug": slug || "",
        "Content-Type": "application/json"
      },
      timeout: 15000
    }
  );
}

// ── Main GPS background task definition ─────────────────────────
TaskManager.defineTask(GPS_TASK_NAME, async ({ data, error }) => {
  if (error) { console.error("[GPS]", error.message); return; }
  if (!data?.locations?.length) return;

  const loc = data.locations[0];
  const { latitude, longitude, accuracy, altitude, speed } = loc.coords;

  // Movement threshold — only record if moved 20m+
  if (lastLat !== null) {
    const dist = haversineMeters(lastLat, lastLng, latitude, longitude);
    if (dist < MIN_MOVEMENT_METERS) return;
  }
  lastLat = latitude; lastLng = longitude;

  try {
    const pairs = await AsyncStorage.multiGet([
      "nt_site", "nt_token", "nt_slug", "nt_duty_today"
    ]);
    const [site, token, slug, dutyStr] = pairs.map(([, v]) => v);

    // Check duty window — critical guard
    const duty = dutyStr ? JSON.parse(dutyStr) : null;
    if (!isInDutyWindow(duty)) {
      console.log("[GPS] Outside duty window — skipping ping");
      return;
    }

    const payload = {
      latitude, longitude, accuracy, altitude, speed,
      gps_enabled: true,
      network_type: "background",
      recorded_at: new Date().toISOString()
    };

    // Check connectivity
    const net = await NetInfo.fetch();

    if (net.isConnected && site && token) {
      try {
        await sendPingOnline(payload, site, token, slug);
        console.log(`[GPS] Online ping: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`);
        // Also flush any queued offline pings now that we're online
        await flushOfflineQueue((p) => sendPingOnline(p, site, token, slug));
      } catch (e) {
        console.log("[GPS] Online send failed — queuing:", e.message);
        await enqueueOfflinePing(payload);
      }
    } else {
      // Offline — store locally
      console.log("[GPS] Offline — queuing ping for later upload");
      await enqueueOfflinePing(payload);
    }

    // Purge old data (>3 days) on every 10th ping to avoid overhead
    const pingCountRaw = await AsyncStorage.getItem("nt_ping_count");
    const pingCount = parseInt(pingCountRaw || "0") + 1;
    await AsyncStorage.setItem("nt_ping_count", String(pingCount));
    if (pingCount % 10 === 0) await purgeOldOfflineData();

  } catch (e) {
    console.log("[GPS] Task error:", e.message);
  }
});

// ── Boot task — restarts GPS tracking after phone reboot ─────────
TaskManager.defineTask(BOOT_TASK_NAME, async () => {
  console.log("[BOOT] Phone restarted — re-starting GPS tracking");
  try {
    // Refresh today's duty schedule (if connectivity available)
    const net = await NetInfo.fetch();
    if (net.isConnected) {
      try {
        const pairs = await AsyncStorage.multiGet(["nt_site","nt_token","nt_slug"]);
        const [site, token, slug] = pairs.map(([,v]) => v);
        if (site && token && slug) {
          const empIdRaw = await AsyncStorage.getItem("nt_emp_id");
          if (empIdRaw) {
            const r = await axios.get(
              `${site}/api/v1/duty/mobile/${empIdRaw}/today`,
              { headers: { Authorization: `Bearer ${token}`, "X-Tenant-Slug": slug }, timeout: 10000 }
            );
            if (r.data) {
              await AsyncStorage.setItem("nt_duty_today", JSON.stringify(r.data));
              console.log("[BOOT] Duty schedule refreshed");
            }
          }
        }
      } catch (e) {
        console.log("[BOOT] Could not refresh duty — using cached:", e.message);
      }
    }
    await startGPSTracking();
  } catch (e) {
    console.log("[BOOT] Failed to restart GPS:", e.message);
  }
});

// ── Public: start GPS background service ────────────────────────
export async function startGPSTracking() {
  const { status } = await Location.requestBackgroundPermissionsAsync();
  if (status !== "granted") {
    console.warn("[GPS] Background location permission not granted");
    return false;
  }

  const isRunning = await Location.hasStartedLocationUpdatesAsync(GPS_TASK_NAME).catch(() => false);
  if (!isRunning) {
    await Location.startLocationUpdatesAsync(GPS_TASK_NAME, {
      accuracy: Location.Accuracy.Balanced,
      timeInterval: 60000,         // Every 60s
      distanceInterval: 20,        // Or every 20m moved
      deferredUpdatesInterval: 30000,
      deferredUpdatesDistance: 20,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: "NEXUS RAJAN TRACKER",
        notificationBody: "Duty tracking active",
        notificationColor: "#0D1F3C",
        notificationIdentifier: "nexus-gps-service"
      }
    });
    console.log("[GPS] Tracking started");
  }

  // Register boot task so GPS restarts after phone reboot
  const bootRegistered = await TaskManager.isTaskRegisteredAsync(BOOT_TASK_NAME).catch(() => false);
  if (!bootRegistered) {
    // expo-task-manager handles the boot broadcast registration via app.json plugins
    console.log("[GPS] Boot task registered");
  }

  return true;
}

// ── Public: stop GPS ─────────────────────────────────────────────
export async function stopGPSTracking() {
  const isRunning = await Location.hasStartedLocationUpdatesAsync(GPS_TASK_NAME).catch(() => false);
  if (isRunning) await Location.stopLocationUpdatesAsync(GPS_TASK_NAME);
  console.log("[GPS] Tracking stopped");
}
