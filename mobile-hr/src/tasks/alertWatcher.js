// New alerts → phone notifications. Runs every 60 s while the app is open and every ~15 min in the
// background (Android's minimum for background fetch). Only alert types switched on in the app notify,
// and only for monitored employees when a monitored list is set.
import * as Notifications from "expo-notifications";
import * as BackgroundFetch from "expo-background-fetch";
import * as TaskManager from "expo-task-manager";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getAlerts, getMonitored } from "../core/api";
import { getConnection } from "../core/session";
import { alertMessage, ALERT_TYPES } from "../core/alertText";
import i18n from "../core/i18n";

export const ALERT_TASK = "TRACKER_HR_ALERT_WATCH";
const SEEN = "nt_last_alert_id";
const PREFS = "nt_alert_prefs";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export async function getAlertPrefs() {
  const raw = await AsyncStorage.getItem(PREFS);
  const saved = raw ? JSON.parse(raw) : {};
  return Object.fromEntries(Object.keys(ALERT_TYPES).map(k => [k, saved[k] !== false]));
}
export const saveAlertPrefs = (p) => AsyncStorage.setItem(PREFS, JSON.stringify(p));

/** Returns how many notifications were shown. First run only remembers the newest alert (no flood). */
export async function checkAlerts() {
  const { token } = await getConnection();
  if (!token) return 0;
  const lang = await AsyncStorage.getItem("nt_lang");
  if (lang && i18n.language !== lang) await i18n.changeLanguage(lang);
  const [{ data: alerts }, prefs, monitored] = await Promise.all([
    getAlerts({ unread_only: true, limit: 50 }),
    getAlertPrefs(),
    getMonitored().then(r => new Set(r.data.map(e => e.id))).catch(() => new Set()),
  ]);
  const lastSeen = Number(await AsyncStorage.getItem(SEEN));
  const newest = Math.max(0, ...alerts.map(a => a.id));
  if (newest) await AsyncStorage.setItem(SEEN, String(Math.max(newest, lastSeen || 0)));
  if (!lastSeen) return 0;
  const fresh = alerts.filter(a => a.id > lastSeen && prefs[a.alert_type] !== false && (!monitored.size || monitored.has(a.employee_id)));
  for (const a of fresh.slice(0, 5)) {
    await Notifications.scheduleNotificationAsync({
      content: { title: i18n.t(ALERT_TYPES[a.alert_type]?.[0] || "Alert"), body: alertMessage(a.message), data: { screen: "Alerts" } },
      trigger: null,
    });
  }
  if (fresh.length > 5) {
    await Notifications.scheduleNotificationAsync({
      content: { title: i18n.t("Alerts"), body: i18n.t("{{n}} more new alerts", { n: fresh.length - 5 }), data: { screen: "Alerts" } },
      trigger: null,
    });
  }
  return fresh.length;
}

TaskManager.defineTask(ALERT_TASK, async () => {
  try {
    const n = await checkAlerts();
    return n ? BackgroundFetch.BackgroundFetchResult.NewData : BackgroundFetch.BackgroundFetchResult.NoData;
  } catch {
    return BackgroundFetch.BackgroundFetchResult.Failed;
  }
});

export async function enableAlertNotifications() {
  const perm = await Notifications.requestPermissionsAsync();
  await Notifications.setNotificationChannelAsync("alerts", { name: i18n.t("Alerts"), importance: Notifications.AndroidImportance.HIGH });
  const registered = await TaskManager.isTaskRegisteredAsync(ALERT_TASK);
  if (!registered) {
    await BackgroundFetch.registerTaskAsync(ALERT_TASK, { minimumInterval: 15 * 60, stopOnTerminate: false, startOnBoot: true });
  }
  return perm.status === "granted";
}

export async function disableAlertNotifications() {
  if (await TaskManager.isTaskRegisteredAsync(ALERT_TASK)) await BackgroundFetch.unregisterTaskAsync(ALERT_TASK);
}
