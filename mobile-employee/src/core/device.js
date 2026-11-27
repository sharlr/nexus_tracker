// Device telemetry sent with every ping / check-in (battery, GPS state, network, phone model)
import * as Battery from "expo-battery";
import * as Device from "expo-device";
import * as Location from "expo-location";
import NetInfo from "@react-native-community/netinfo";

export const phoneModel = () => [Device.manufacturer, Device.modelName].filter(Boolean).join(" ") || "Android";

export async function networkType() {
  const s = await NetInfo.fetch();
  if (!s.isConnected) return "offline";
  if (s.type === "wifi") return "WIFI";
  if (s.type === "cellular") return (s.details?.cellularGeneration || "cell").toUpperCase();
  return s.type;
}

export async function telemetry() {
  const [level, gps, net] = await Promise.all([
    Battery.getBatteryLevelAsync().catch(() => -1),
    Location.hasServicesEnabledAsync().catch(() => true),
    networkType().catch(() => null),
  ]);
  return {
    battery_level: level >= 0 ? Math.round(level * 100) : null,
    gps_enabled: gps,
    network_type: net,
    phone_model: phoneModel(),
  };
}

/** Current position with a short timeout, falling back to the last known one. */
export async function currentPosition() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== "granted") throw new Error("location_denied");
  try {
    const p = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 15000)),
    ]);
    return p.coords;
  } catch {
    const last = await Location.getLastKnownPositionAsync();
    if (last) return last.coords;
    throw new Error("no_position");
  }
}
