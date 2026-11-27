// Alert messages are stored in English by the server; re-render the known shapes in the app language.
import i18n from "./i18n";

const PATTERNS = [
  [/^(?<name>.+) has GPS disabled$/, "{{name}} has GPS disabled"],
  [/^GPS disabled on (?<name>.+)'s phone$/, "{{name}} has GPS disabled"],
  [/^(?<name>.+?)(?:'s)? battery at (?<n>\d+)%$/, "{{name}}'s battery at {{n}}%"],
  [/^(?<name>.+) arrived at (?<client>.+)$/, "{{name}} arrived at {{client}}"],
  [/^(?<name>.+) checked in (?<n>\d+) minutes late$/, "{{name}} checked in {{n}} minutes late"],
  [/^(?<name>.+) checked out (?<n>\d+) minutes early$/, "{{name}} checked out {{n}} minutes early"],
  [/^(?<name>.+) checked out early$/, "{{name}} checked out early"],
  [/^(?<name>.+) has not moved or reported for over (?<n>\d+) minutes$/, "{{name}} has not moved or reported for over {{n}} minutes"],
  [/^(?<name>.+) stationary for over (?<n>\d+) minutes at (?<client>.+)$/, "{{name}} stationary for over {{n}} minutes at {{client}}"],
  [/^(?<name>.+) did not check out on (?<date>[\d-]+)$/, "{{name}} did not check out on {{date}}"],
  [/^(?<name>.+) did not check out$/, "{{name}} did not check out"],
  [/^(?<name>.+) left the assigned territory$/, "{{name}} left the assigned territory"],
  [/^(?<name>.+) has not checked in today$/, "{{name}} has not checked in today"],
];

export function alertMessage(message) {
  if (!message) return "";
  for (const [re, key] of PATTERNS) {
    const m = re.exec(message);
    if (m) return i18n.t(key, m.groups);
  }
  return message;
}

export const ALERT_TYPES = {
  gps_off: ["GPS off", "red"], low_battery: ["Low battery", "amber"], geofence: ["Geofence", "blue"],
  inactivity: ["No activity", "amber"], late_checkin: ["Late check-in", "purple"],
  early_checkout: ["Early check-out", "purple"], no_checkout: ["No check-out", "red"],
};
