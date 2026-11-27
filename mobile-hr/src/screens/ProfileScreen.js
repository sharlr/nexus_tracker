// HR profile: phone-notification preferences per alert type, monitored employees, language, fingerprint, sign out
import React, { useCallback, useState } from "react";
import { View, Text, ScrollView, StyleSheet, Alert, Switch, TouchableOpacity } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import * as LocalAuthentication from "expo-local-authentication";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "react-i18next";
import { Card, Row, Button, Avatar, LangSwitch, Empty } from "../core/ui";
import { C } from "../core/theme";
import { getMe, listEmployees, getMonitored, setMonitored } from "../core/api";
import { getConnection, signOut, loadBiometric, disableBiometric } from "../core/session";
import { getAlertPrefs, saveAlertPrefs, enableAlertNotifications, disableAlertNotifications } from "../tasks/alertWatcher";
import { ALERT_TYPES } from "../core/alertText";
import { errText, roleLabel } from "../core/format";

export default function ProfileScreen() {
  const { t } = useTranslation();
  const nav = useNavigation();
  const [me, setMe] = useState(null);
  const [site, setSite] = useState("");
  const [prefs, setPrefs] = useState({});
  const [emps, setEmps] = useState([]);
  const [watched, setWatched] = useState(new Set());
  const [bio, setBio] = useState({ available: false, on: false });

  useFocusEffect(useCallback(() => {
    getMe().then(r => setMe(r.data)).catch(() => {});
    getConnection().then(c => setSite(c.site));
    getAlertPrefs().then(setPrefs);
    listEmployees().then(r => setEmps(r.data.filter(e => e.role === "field_employee" && e.is_active))).catch(() => {});
    getMonitored().then(r => setWatched(new Set(r.data.map(e => e.id)))).catch(() => {});
    (async () => {
      const available = (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
      setBio({ available, on: !!(await loadBiometric().catch(() => null)) });
    })();
  }, []));

  const togglePref = (k, v) => { const p = { ...prefs, [k]: v }; setPrefs(p); saveAlertPrefs(p); };
  const toggleWatch = async (id) => {
    const next = new Set(watched);
    next.has(id) ? next.delete(id) : next.add(id);
    setWatched(next);
    try { await setMonitored([...next]); } catch (e) { Alert.alert(t("Error"), errText(e)); }
  };
  const logout = () => Alert.alert(t("Sign out"), t("Sign out of the HR app? Alert notifications stop on this phone."), [
    { text: t("Cancel"), style: "cancel" },
    { text: t("Sign out"), style: "destructive", onPress: async () => {
      await disableAlertNotifications();
      await signOut();
      nav.reset({ index: 0, routes: [{ name: "Login" }] });
    } },
  ]);

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 30 }}>
      <View style={st.top}>
        {me && <Avatar id={me.id} name={me.full_name} size={64} />}
        <Text style={st.name}>{me?.full_name}</Text>
        <Text style={st.sub}>{roleLabel(me?.role)} · {me?.tenant_name}</Text>
      </View>

      <Card title={t("Phone notifications")}>
        <Text style={st.help}>{t("You get a notification on this phone for each new alert of the types switched on below.")}</Text>
        {Object.entries(ALERT_TYPES).map(([k, [label]]) => (
          <View key={k} style={st.setting}>
            <Text style={st.label}>{t(label)}</Text>
            <Switch value={prefs[k] !== false} onValueChange={v => togglePref(k, v)} trackColor={{ true: C.green }} />
          </View>
        ))}
        <View style={{ padding: 12 }}>
          <Button kind="outline" title={t("Allow notifications")} onPress={() => enableAlertNotifications().then(ok => !ok && Alert.alert(t("Notifications are blocked"), t("Allow notifications for this app in the phone settings.")))} />
        </View>
      </Card>

      <Card title={t("Monitored employees")} right={<Text style={st.meta}>{watched.size ? t("{{n}} selected", { n: watched.size }) : t("Everyone")}</Text>}>
        <Text style={st.help}>{t("Notifications only for these employees. Select none to follow everyone.")}</Text>
        {emps.map(e => (
          <TouchableOpacity key={e.id} style={st.setting} onPress={() => toggleWatch(e.id)}>
            <Text style={st.label}>{e.full_name}</Text>
            <View style={[st.box, watched.has(e.id) && st.boxOn]}>{watched.has(e.id) ? <Text style={{ color: "#fff", fontWeight: "800" }}>✓</Text> : null}</View>
          </TouchableOpacity>
        ))}
        {!emps.length && <Empty>{t("No employees found")}</Empty>}
      </Card>

      <Card title={t("Settings")}>
        <View style={st.setting}>
          <Text style={st.label}>{t("Language")}</Text>
          <LangSwitch onChange={() => AsyncStorage.setItem("nt_lang_picked", "1")} />
        </View>
        {bio.available && (
          <View style={st.setting}>
            <Text style={st.label}>{t("Fingerprint sign-in")}</Text>
            <Switch value={bio.on} trackColor={{ true: C.green }}
              onValueChange={on => on ? Alert.alert(t("Fingerprint sign-in"), t("Sign out, then sign in with your password once to enable it."))
                : disableBiometric().then(() => setBio({ ...bio, on: false }))} />
          </View>
        )}
        <Row label={t("Server")} value={(site || "").replace(/^https?:\/\//, "")} last />
      </Card>

      <Button kind="danger" icon="🚪" title={t("Sign out")} onPress={logout} style={{ marginHorizontal: 12, marginTop: 16 }} />
      <Text style={st.copy}>© NEXUS RAJAN 2026 · v2.1</Text>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  top: { alignItems: "center", paddingVertical: 18, backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: C.line, gap: 4 },
  name: { fontSize: 19, fontWeight: "800", color: C.ink, marginTop: 6 },
  sub: { fontSize: 12, color: C.muted },
  help: { fontSize: 12, color: C.muted, paddingHorizontal: 14, paddingTop: 10 },
  meta: { fontSize: 11, color: C.muted },
  setting: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: "#F0F2F4" },
  label: { fontSize: 14, color: C.ink, fontWeight: "600" },
  box: { width: 22, height: 22, borderRadius: 5, borderWidth: 2, borderColor: C.line, alignItems: "center", justifyContent: "center" },
  boxOn: { backgroundColor: C.brand, borderColor: C.brand },
  copy: { textAlign: "center", color: "#B0B8BF", fontSize: 11, marginTop: 20 },
});
