// Profile + today's duty, refreshed from the server and cached for the background GPS task
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getMe, getTodayShift } from "./api";
import { KEYS } from "./session";

let cached = null;

export async function refreshProfile() {
  const [me, shift] = await Promise.all([getMe(), getTodayShift().catch(() => ({ data: null }))]);
  cached = me.data;
  const duty = me.data.duty_type
    ? { duty_type: me.data.duty_type, start_time: me.data.start_time, end_time: me.data.end_time,
        grace_after_min: me.data.grace_after_min, for_date: new Date().toDateString() }
    : null;
  await AsyncStorage.multiSet([
    [KEYS.duty, JSON.stringify(duty)],
    [KEYS.shift, shift.data?.is_active ? "1" : "0"],
  ]);
  return { me: me.data, shift: shift.data, duty };
}

export const cachedProfile = () => cached;

export const setShiftActive = (active) => AsyncStorage.setItem(KEYS.shift, active ? "1" : "0");
