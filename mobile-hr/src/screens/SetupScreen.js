// Connect the app to a server + company (once per phone)
import React, { useState } from "react";
import { View, Text, StyleSheet, Alert, ScrollView } from "react-native";
import { useTranslation } from "react-i18next";
import { Button, Field, LangSwitch } from "../core/ui";
import { C } from "../core/theme";
import { connect } from "../core/session";

// Public server; an address can still be typed for a local/test server
const DEFAULT_SERVER = "tr.nexusrajan.com";

export default function SetupScreen({ navigation }) {
  const { t } = useTranslation();
  const [server, setServer] = useState(DEFAULT_SERVER);
  const [company, setCompany] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!server.trim() || !company.trim()) return Alert.alert(t("Enter the server address and the company code"));
    setLoading(true);
    try {
      const info = await connect(server, company);
      Alert.alert(t("Connected"), info.name, [{ text: t("Continue"), onPress: () => navigation.reset({ index: 0, routes: [{ name: "Login" }] }) }]);
    } catch (e) {
      Alert.alert(t("Connection failed"), e.response?.status === 404 ? t("Company not found. Check the company code.") : t("The server cannot be reached. Check the address and your network."));
    } finally { setLoading(false); }
  };

  return (
    <ScrollView contentContainerStyle={st.wrap} keyboardShouldPersistTaps="handled">
      <View style={st.lang}><LangSwitch /></View>
      <Text style={st.title}>{t("Connect to your company")}</Text>
      <Text style={st.sub}>{t("Your administrator gives you these two values.")}</Text>
      <Field label={t("Server address")} value={server} onChangeText={setServer} placeholder="tr.nexusrajan.com"
        autoCapitalize="none" autoCorrect={false} keyboardType="url" />
      <Field label={t("Company code")} value={company} onChangeText={setCompany} placeholder="demo" autoCapitalize="none" autoCorrect={false} />
      <Button title={t("Connect")} onPress={submit} loading={loading} />
    </ScrollView>
  );
}

const st = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: "center", padding: 24, backgroundColor: C.canvas },
  lang: { position: "absolute", top: 48, right: 20 },
  title: { fontSize: 22, fontWeight: "800", color: C.ink, marginBottom: 6 },
  sub: { fontSize: 14, color: C.muted, marginBottom: 22 },
});
