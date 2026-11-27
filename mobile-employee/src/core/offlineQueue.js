// Pings recorded without network are kept on the phone (max 3 days) and uploaded when back online.
// Each queued ping keeps its own recorded_at, which the server accepts for up to 3 days.
import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "nt_offline_queue";
const RETENTION_MS = 3 * 24 * 60 * 60 * 1000;
const MAX_ITEMS = 5000; // shortcut: whole queue is one AsyncStorage value; move to SQLite if phones stay offline for days

const fresh = (q) => q.filter(i => Date.now() - new Date(i.recorded_at).getTime() < RETENTION_MS).slice(-MAX_ITEMS);

async function read() {
  try { return JSON.parse((await AsyncStorage.getItem(KEY)) || "[]"); } catch { return []; }
}

export async function enqueue(ping) {
  const q = await read();
  q.push(ping);
  await AsyncStorage.setItem(KEY, JSON.stringify(fresh(q)));
}

export async function queueSize() {
  return (await read()).length;
}

let flushing = false;
/** Upload queued pings in order; stops at the first network failure and keeps the rest. */
export async function flush(send) {
  if (flushing) return;
  flushing = true;
  try {
    const q = fresh(await read());
    let sent = 0;
    for (const ping of q) {
      try { await send(ping); sent++; }
      catch (e) { if (!e.response) break; sent++; } // a 4xx is dropped (would never succeed), a network error stops the flush
    }
    const rest = fresh(await read()).slice(sent); // pings queued during the flush are kept
    await AsyncStorage.setItem(KEY, JSON.stringify(rest));
  } finally {
    flushing = false;
  }
}
