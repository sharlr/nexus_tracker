// First-launch guard: the app only opens after the setup password from the administrator.
// "UninstallApp" clears all app data so the phone can be handed back.
import React, { useState } from "react";
import { View, Text, TextInput, StyleSheet, Alert, KeyboardAvoidingView, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "react-i18next";
import { Button, LangSwitch } from "../core/ui";
import { C } from "../core/theme";
import { forgetServer } from "../core/session";
import { disableAlertNotifications as stopTracking } from "../tasks/alertWatcher";

// shortcut: shared passwords baked into the app, as in the original design; move to a server-issued code for real device management
const SETUP_PASSWORD = "SetupNexusRajan";
const UNINSTALL_PASSWORD = "UninstallApp";

export default function SetupGuardScreen({ onAuthorized }) {
  const { t } = useTranslation();
  const [password, setPassword] = useState("");

  const submit = async () => {
    if (password === SETUP_PASSWORD) {
      await AsyncStorage.setItem("nt_setup_authorized", "true");
      onAuthorized();
    } else if (password === UNINSTALL_PASSWORD) {
      Alert.alert(t("Remove app data"), t("All data stored by this app on the phone will be deleted. You can then uninstall it."), [
        { text: t("Cancel"), style: "cancel" },
        { text: t("Delete data"), style: "destructive", onPress: async () => {
          await stopTracking();
          await forgetServer();
          await AsyncStorage.clear();
          Alert.alert(t("Done"), t("All data has been deleted. You can now uninstall the app."));
        } },
      ]);
    } else {
      setPassword("");
      Alert.alert(t("Access denied"), t("Incorrect password. Contact your administrator."));
    }
  };

  return (
    <KeyboardAvoidingView style={st.wrap} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={st.lang}><LangSwitch dark /></View>
      <View style={st.logo}><Text style={{ fontSize: 34 }}>🔒</Text></View>
      <Text style={st.title}>Tracker</Text>
      <Text style={st.text}>{t("This application is protected. Enter the setup password provided by your administrator.")}</Text>
      <TextInput value={password} onChangeText={setPassword} placeholder={t("Setup password")} placeholderTextColor="rgba(255,255,255,0.6)"
        secureTextEntry autoCapitalize="none" autoCorrect={false} style={st.input} onSubmitEditing={submit} returnKeyType="done" />
      <Button kind="outline" title={t("Continue")} onPress={submit} disabled={!password} style={{ alignSelf: "stretch", borderColor: "#fff" }} />
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.brand, alignItems: "center", justifyContent: "center", padding: 28 },
  lang: { position: "absolute", top: 48, right: 20 },
  logo: { width: 84, height: 84, borderRadius: 42, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center", marginBottom: 16 },
  title: { color: "#fff", fontSize: 28, fontWeight: "800", marginBottom: 10 },
  text: { color: "rgba(255,255,255,0.9)", fontSize: 14, textAlign: "center", lineHeight: 21, marginBottom: 24 },
  input: { alignSelf: "stretch", height: 50, borderRadius: 8, paddingHorizontal: 14, color: "#fff", fontSize: 16, backgroundColor: "rgba(255,255,255,0.15)", borderWidth: 1, borderColor: "rgba(255,255,255,0.35)", marginBottom: 12 },
});
