// GPS check-in / check-out (guide: one big button, telemetry card, shortcut to start a visit)
import React, { useCallback, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Alert, ScrollView, ActivityIndicator } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { Card, Row } from "../core/ui";
import { C } from "../core/theme";
import { checkIn, checkOut, getTodayShift, getMyRoute } from "../core/api";
import { currentPosition, telemetry } from "../core/device";
import { setShiftActive, cachedProfile, refreshProfile } from "../core/profile";
import { startTracking } from "../tasks/gpsTask";
import { errText, fmtTime, fmtDuration, km, minutesSince, todayISO } from "../core/format";

export default function CheckInScreen() {
  const { t } = useTranslation();
  const nav = useNavigation();
  const [shift, setShift] = useState(null);
  const [last, setLast] = useState(null);
  const [kmToday, setKmToday] = useState(0);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const r = await getTodayShift().catch(() => null);
    setShift(r?.data || null);
    const me = cachedProfile() || (await refreshProfile().catch(() => null))?.me;
    if (me) getMyRoute(me.id, todayISO()).then(x => setKmToday(x.data.total_km || 0)).catch(() => {});
  };
  useFocusEffect(useCallback(() => { load(); }, []));

  const record = async (kind) => {
    setBusy(true);
    try {
      const pos = await currentPosition();
      const tel = await telemetry();
      const payload = { latitude: pos.latitude, longitude: pos.longitude, accuracy: pos.accuracy, ...tel };
      if (kind === "in") {
        await checkIn(payload);
        await setShiftActive(true);
        startTracking().catch(() => {});
      } else {
        const r = await checkOut(payload);
        await setShiftActive(false);
        Alert.alert(t("Checked out"), t("Distance: {{km}} · Time: {{time}}", { km: km(r.data.total_km), time: fmtDuration(r.data.total_minutes) }));
      }
      setLast({ ...payload, at: new Date().toISOString(), kind });
      await load();
    } catch (e) {
      const msg = e.message === "location_denied" ? t("Location permission is needed to check in.")
        : e.message === "no_position" ? t("Your position could not be found. Go outside or turn GPS on and try again.")
        : errText(e, kind === "in" ? "Check-in failed" : "Check-out failed");
      Alert.alert(t("Error"), msg);
    } finally { setBusy(false); }
  };

  const active = !!shift?.is_active;
  const confirmOut = () => Alert.alert(t("Check Out"), t("End your shift now?"), [
    { text: t("Cancel"), style: "cancel" }, { text: t("Check Out"), style: "destructive", onPress: () => record("out") },
  ]);

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
      <View style={st.center}>
        <TouchableOpacity accessibilityRole="button" onPress={active ? confirmOut : () => record("in")} disabled={busy}
          style={[st.big, { backgroundColor: active ? C.red : C.brand }, busy && { opacity: 0.7 }]}>
          {busy ? <ActivityIndicator color="#fff" size="large" /> : (
            <>
              <Text style={{ fontSize: 40 }}>{active ? "⏹" : "📍"}</Text>
              <Text style={st.bigText}>{active ? t("Check Out Now") : t("Check In Now")}</Text>
            </>
          )}
        </TouchableOpacity>
        <Text style={st.hint}>{t("Records GPS, battery, GPS status and network type")}</Text>
      </View>

      <Card title={t("Today's shift")}>
        <Row label={t("Check-in")} value={shift?.checked_in_at ? fmtTime(shift.checked_in_at) : "—"} />
        <Row label={t("Check-out")} value={shift?.checked_out_at ? fmtTime(shift.checked_out_at) : active ? t("Active") : "—"} valueStyle={active ? { color: C.green } : null} />
        <Row label={t("Time")} value={shift ? fmtDuration(active ? minutesSince(shift.checked_in_at) : shift.total_minutes) : "—"} />
        <Row label={t("KM today")} value={km(kmToday)} valueStyle={{ color: C.brand }} last />
      </Card>

      {last && (
        <Card title={`✓ ${last.kind === "in" ? t("Last check-in") : t("Last check-out")} — ${fmtTime(last.at)}`}>
          <Row label={t("Location")} value={`${last.latitude.toFixed(4)}, ${last.longitude.toFixed(4)}`} />
          <Row label={t("Battery")} value={last.battery_level != null ? `${last.battery_level}%` : "—"} valueStyle={{ color: (last.battery_level ?? 100) <= 20 ? C.red : C.green }} />
          <Row label="GPS" value={last.gps_enabled ? t("Background ✓") : t("Off")} valueStyle={{ color: last.gps_enabled ? C.green : C.red }} />
          <Row label={t("Network")} value={last.network_type} />
          <Row label={t("Device")} value={last.phone_model} last />
        </Card>
      )}

      <TouchableOpacity style={st.visit} onPress={() => nav.navigate("Visits", { start: Date.now() })}>
        <Text style={st.visitText}>{t("At a client? Start a Visit →")}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  center: { alignItems: "center", paddingTop: 24, paddingBottom: 8 },
  big: { width: 190, height: 190, borderRadius: 95, alignItems: "center", justifyContent: "center", elevation: 6, shadowColor: C.brand, shadowOpacity: 0.3, shadowRadius: 12 },
  bigText: { color: "#fff", fontSize: 16, fontWeight: "800", marginTop: 6 },
  hint: { fontSize: 12, color: C.muted, marginTop: 12 },
  visit: { marginHorizontal: 12, marginTop: 12, padding: 14, borderRadius: 10, backgroundColor: C.brandLight, borderWidth: 1, borderColor: "#BBD9F8", alignItems: "center" },
  visitText: { color: C.brandDark, fontWeight: "700" },
});
