// NEXUS RAJAN TRACKER PRO — Offline queue manager
// Collects pings when offline, uploads when online, clears after 3 days
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";

const QUEUE_KEY = "nt_offline_queue";
const RETENTION_DAYS = 3;

export async function enqueueOfflinePing(payload) {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    const queue = raw ? JSON.parse(raw) : [];
    queue.push({ ...payload, queued_at: new Date().toISOString() });
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch (e) {
    console.log("[OfflineQueue] enqueue failed:", e.message);
  }
}

export async function flushOfflineQueue(apiSendPing) {
  try {
    const state = await NetInfo.fetch();
    if (!state.isConnected) return;

    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    if (!raw) return;
    const queue = JSON.parse(raw);
    if (!queue.length) return;

    console.log(`[OfflineQueue] Flushing ${queue.length} offline pings`);
    const failed = [];

    for (const item of queue) {
      try {
        await apiSendPing(item);
      } catch {
        failed.push(item);
      }
    }

    // Keep only failed items + purge entries older than RETENTION_DAYS
    const cutoff = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
    const retained = failed.filter(
      (i) => new Date(i.queued_at).getTime() > cutoff
    );
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(retained));
    console.log(`[OfflineQueue] Flushed. Retained: ${retained.length}`);
  } catch (e) {
    console.log("[OfflineQueue] flush failed:", e.message);
  }
}

export async function purgeOldOfflineData() {
  // Called on app start to clean data older than 3 days
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    if (!raw) return;
    const queue = JSON.parse(raw);
    const cutoff = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
    const fresh = queue.filter(
      (i) => new Date(i.queued_at).getTime() > cutoff
    );
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(fresh));
    console.log(`[OfflineQueue] Purged old data. Kept: ${fresh.length}`);
  } catch {}
}
