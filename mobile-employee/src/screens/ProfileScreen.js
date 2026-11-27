// Profile (guide: reports to, department, branch, shift, device, server) + language, fingerprint, sign out
import React, { useCallback, useState } from "react";
import { View, Text, ScrollView, StyleSheet, Alert, Switch, Linking } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import * as LocalAuthentication from "expo-local-authentication";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "react-i18next";
import { Card, Row, Button, Avatar, LangSwitch } from "../core/ui";
import { C } from "../core/theme";
import { refreshProfile, cachedProfile } from "../core/profile";
import { getConnection, signOut, loadBiometric, disableBiometric } from "../core/session";
import { phoneModel } from "../core/device";
import { stopTracking } from "../tasks/gpsTask";
import { empCode, roleLabel } from "../core/format";

export default function ProfileScreen() {
  const { t } = useTranslation();
  const nav = useNavigation();
  const [me, setMe] = useState(cachedProfile());
  const [site, setSite] = useState("");
  const [bio, setBio] = useState({ available: false, on: false });
  const [perm, setPerm] = useState("");

  useFocusEffect(useCallback(() => {
    refreshProfile().then(p => setMe(p.me)).catch(() => {});
    getConnection().then(c => setSite(c.site));
    (async () => {
      const available = (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
      setBio({ available, on: !!(await loadBiometric().catch(() => null)) });
      setPerm((await Location.getBackgroundPermissionsAsync()).status);
    })();
  }, []));

  const toggleBio = (on) => {
    if (on) return Alert.alert(t("Fingerprint sign-in"), t("Sign out, then sign in with your password once to enable it."));
    disableBiometric().then(() => setBio({ ...bio, on: false }));
  };

  const logout = () => Alert.alert(t("Sign out"), t("Sign out? GPS tracking stops on this phone until you sign in again."), [
    { text: t("Cancel"), style: "cancel" },
    { text: t("Sign out"), style: "destructive", onPress: async () => {
      await stopTracking();
      await signOut();
      nav.reset({ index: 0, routes: [{ name: "Login" }] });
    } },
  ]);

  const shift = me?.duty_type === "off" ? t("Day off") : me?.start_time ? `${me.start_time.slice(0, 5)} – ${me.end_time.slice(0, 5)}` : t("Not scheduled");

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 30 }}>
      <View style={st.top}>
        {me && <Avatar id={me.id} name={me.full_name} size={72} />}
        <Text style={st.name}>{me?.full_name}</Text>
        <Text style={st.sub}>{roleLabel(me?.role)}{me ? ` · ${empCode(me.id)}` : ""}</Text>
      </View>

      <Card>
        <Row label={`👤 ${t("Reports to")}`} value={me?.supervisor_name ? `${me.supervisor_name} (${roleLabel(me.supervisor_role)})` : "—"} />
        <Row label={`🏢 ${t("Department")}`} value={me?.department} />
        <Row label={`🏪 ${t("Branch")}`} value={me?.branch} />
        <Row label={`🗺️ ${t("Territory")}`} value={me?.territory} />
        <Row label={`⏰ ${t("Shift (today)")}`} value={shift} />
        <Row label={`📱 ${t("Device")}`} value={phoneModel()} />
        <Row label={`🌐 ${t("Server")}`} value={(site || "").replace(/^https?:\/\//, "")} last />
      </Card>

      <Card title={t("Settings")}>
        <View style={st.setting}>
          <Text style={st.label}>{t("Language")}</Text>
          <LangSwitch onChange={() => AsyncStorage.setItem("nt_lang_picked", "1")} />
        </View>
        {bio.available && (
          <View style={st.setting}>
            <Text style={st.label}>{t("Fingerprint sign-in")}</Text>
            <Switch value={bio.on} onValueChange={toggleBio} trackColor={{ true: C.green }} />
          </View>
        )}
        <View style={[st.setting, { borderBottomWidth: 0 }]}>
          <View style={{ flex: 1 }}>
            <Text style={st.label}>{t("Background location")}</Text>
            <Text style={st.sub}>{perm === "granted" ? t("Allowed all the time ✓") : t("Not allowed all the time — your route is not recorded")}</Text>
          </View>
          {perm !== "granted" && <Button kind="outline" title={t("Settings")} style={{ height: 36 }} onPress={() => Linking.openSettings()} />}
        </View>
      </Card>

      <Button kind="danger" icon="🚪" title={t("Sign out")} onPress={logout} style={{ marginHorizontal: 12, marginTop: 16 }} />
      <Text style={st.copy}>© NEXUS RAJAN 2026 · v2.1</Text>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  top: { alignItems: "center", paddingVertical: 20, backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: C.line, gap: 4 },
  name: { fontSize: 20, fontWeight: "800", color: C.ink, marginTop: 8 },
  sub: { fontSize: 12, color: C.muted },
  setting: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#F0F2F4" },
  label: { fontSize: 14, color: C.ink, fontWeight: "600" },
  copy: { textAlign: "center", color: "#B0B8BF", fontSize: 11, marginTop: 20 },
});
