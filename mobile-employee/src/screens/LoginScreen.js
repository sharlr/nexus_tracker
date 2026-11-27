// Sign in with email + password, or with the fingerprint once enabled (guide: "Login with Biometric")
import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, Alert, ScrollView, TouchableOpacity } from "react-native";
import * as LocalAuthentication from "expo-local-authentication";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "react-i18next";
import { Button, Field, LangSwitch } from "../core/ui";
import { C } from "../core/theme";
import { getCompany, signIn, loadBiometric, saveBiometric, forgetServer } from "../core/session";
import { refreshProfile } from "../core/profile";
import { startTracking, flushQueue } from "../tasks/gpsTask";
import { roleLabel } from "../core/format";
import i18n from "../core/i18n";

export const ALLOWED_ROLES = ["field_employee", "supervisor"];

export default function LoginScreen({ navigation }) {
  const { t } = useTranslation();
  const [company, setCompany] = useState(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [bio, setBio] = useState(false);

  useEffect(() => {
    getCompany().then(setCompany);
    (async () => {
      const saved = await loadBiometric().catch(() => null);
      const ok = saved && (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
      setBio(!!ok);
      if (saved?.email) setEmail(saved.email);
    })();
  }, []);

  const finish = async (data, mail, pass, offerBio) => {
    if (data.language && !(await AsyncStorage.getItem("nt_lang_picked"))) {
      i18n.changeLanguage(data.language);
    }
    await refreshProfile().catch(() => {});
    const gps = await startTracking().catch(() => "denied");
    flushQueue().catch(() => {});
    const go = () => navigation.reset({ index: 0, routes: [{ name: "Main" }] });
    const afterGps = () => {
      if (gps !== "running") {
        Alert.alert(t("Location permission"), t("Allow location “All the time” in the phone settings so your route is recorded during duty hours."), [{ text: "OK", onPress: go }]);
      } else go();
    };
    if (offerBio && (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync())) {
      Alert.alert(t("Fingerprint sign-in"), t("Use your fingerprint to sign in next time?"), [
        { text: t("Not now"), style: "cancel", onPress: afterGps },
        { text: t("Enable"), onPress: async () => { await saveBiometric(mail, pass); afterGps(); } },
      ]);
    } else afterGps();
  };

  const login = async (mail, pass, offerBio) => {
    setLoading(true);
    try {
      const data = await signIn(mail, pass, ALLOWED_ROLES);
      await finish(data, mail, pass, offerBio);
    } catch (e) {
      if (e.message === "wrong_app") Alert.alert(t("Wrong app"), t("Your account ({{role}}) uses the HR app or the web console.", { role: roleLabel(e.role) }));
      else if (e.response?.status === 401) Alert.alert(t("Sign-in failed"), t("Invalid email or password"));
      else if (e.response?.status === 403) Alert.alert(t("Sign-in failed"), t("This company account is suspended."));
      else Alert.alert(t("Sign-in failed"), t("The server cannot be reached. Check the address and your network."));
    } finally { setLoading(false); }
  };

  const withFingerprint = async () => {
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: t("Sign in with your fingerprint"), cancelLabel: t("Cancel") });
    if (!r.success) return;
    const saved = await loadBiometric();
    if (saved) login(saved.email, saved.password, false);
  };

  const changeCompany = () => Alert.alert(t("Change company"), t("Disconnect this phone from {{name}}?", { name: company?.name || "" }), [
    { text: t("Cancel"), style: "cancel" },
    { text: t("Change"), style: "destructive", onPress: async () => { await forgetServer(); navigation.reset({ index: 0, routes: [{ name: "Setup" }] }); } },
  ]);

  return (
    <ScrollView contentContainerStyle={st.wrap} keyboardShouldPersistTaps="handled">
      <View style={st.hero}>
        <View style={st.lang}><LangSwitch dark onChange={() => AsyncStorage.setItem("nt_lang_picked", "1")} /></View>
        <View style={st.logo}><Text style={st.logoText}>{(company?.name || "ST").split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase()}</Text></View>
        <Text style={st.company}>{company?.name || "Super Tracker"}</Text>
        <Text style={st.appName}>{t("Employee app")}</Text>
      </View>
      <View style={st.form}>
        <Text style={st.h1}>{t("Sign in")}</Text>
        <Text style={st.sub}>{t("Use your account credentials")}</Text>
        <Field label={t("Email")} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="nom@entreprise.com" />
        <Field label={t("Password")} value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" placeholder="••••••••" />
        <Button title={t("Sign in")} onPress={() => (email && password ? login(email, password, true) : Alert.alert(t("Enter your email and password")))} loading={loading} />
        {bio && (
          <>
            <Text style={st.or}>— {t("or use biometric")} —</Text>
            <Button kind="outline" icon="👆" title={t("Fingerprint")} onPress={withFingerprint} disabled={loading} />
          </>
        )}
        <TouchableOpacity onPress={changeCompany} style={{ marginTop: 22 }}>
          <Text style={st.link}>{t("Change company")}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  wrap: { flexGrow: 1, backgroundColor: "#fff" },
  hero: { backgroundColor: C.brand, alignItems: "center", paddingTop: 70, paddingBottom: 28 },
  lang: { position: "absolute", top: 44, right: 16 },
  logo: { width: 64, height: 64, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center", marginBottom: 10 },
  logoText: { color: "#fff", fontSize: 24, fontWeight: "800" },
  company: { color: "#fff", fontSize: 20, fontWeight: "800" },
  appName: { color: "rgba(255,255,255,0.85)", fontSize: 12, marginTop: 2 },
  form: { padding: 22 },
  h1: { fontSize: 20, fontWeight: "800", color: C.ink },
  sub: { fontSize: 13, color: C.muted, marginBottom: 18 },
  or: { textAlign: "center", color: C.muted, fontSize: 12, marginVertical: 14 },
  link: { textAlign: "center", color: C.brand, fontWeight: "600" },
});
