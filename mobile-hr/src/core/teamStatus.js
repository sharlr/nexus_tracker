// One status per employee for lists, KPIs and map pins (from /reports/hr/team-status rows)
import { C } from "./theme";

export const STATUS = {
  active: ["On shift", "green", C.green],
  gps_off: ["GPS off", "red", C.red],
  low_battery: ["Low battery", "amber", C.amber],
  checked_out: ["Checked out", "gray", "#8D99A6"],
  not_checked_in: ["Not checked in", "amber", C.amber],
  off: ["Day off", "gray", "#B0B8BF"],
};

export function statusOf(e) {
  if (e.shift_active) {
    if (e.gps_enabled === false) return "gps_off";
    if (e.battery_level != null && e.battery_level <= 20) return "low_battery";
    return "active";
  }
  if (e.checked_out_at) return "checked_out";
  if (e.duty_type === "off") return "off";
  return "not_checked_in";
}
