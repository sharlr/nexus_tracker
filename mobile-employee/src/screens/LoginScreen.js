// NEXUS RAJAN TRACKER EMPLOYEE — Login
// On login: refreshes duty, starts GPS, flushes any offline queue
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import React, { useState, useEffect } from "react";
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet, Alert } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import { useTranslation } from "react-i18next";
import { login, getTodayDuty, sendPing } from "../services/api";
import { startGPSTracking } from "../tasks/gpsTask";
import { flushOfflineQueue } from "../services/offlineQueue";

export default function LoginScreen({ navigation }) {
  const { t, i18n } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [branding, setBranding] = useState(null);
  const [slug, setSlug] = useState("");

  useEffect(() => {
    AsyncStorage.multiGet(["nt_branding","nt_slug"]).then(([[,b],[,s]]) => {
      if (b) setBranding(JSON.parse(b));
      if (s) setSlug(s);
    });
  }, []);

  const handleLogin = async () => {
    if (!email || !password) { Alert.alert("Fill all fields"); return; }
    setLoading(true);
    try {
      const data = await login(email, password);

      // Decode JWT to get employee ID
      const payload = JSON.parse(atob(data.access_token.split(".")[1]));
      const empId = payload.sub;

      await AsyncStorage.multiSet([
        ["nt_token",   data.access_token],
        ["nt_role",    data.role],
        ["nt_name",    data.full_name],
        ["nt_emp_id",  String(empId)],
        ["nt_lang",    data.language || "en"]
      ]);

      i18n.changeLanguage(data.language || "en");

      // Download today's duty schedule — GPS task needs this
      try {
        const duty = await getTodayDuty(empId);
        if (duty.data) {
          await AsyncStorage.setItem("nt_duty_today", JSON.stringify(duty.data));
        }
      } catch (e) {
        console.log("[Login] Could not fetch duty — using cached if any");
      }

      // Start background GPS tracking (duty-window aware)
      await startGPSTracking();

      // Flush any pings that were queued offline
      const net = await NetInfo.fetch();
      if (net.isConnected) {
        flushOfflineQueue(sendPing).catch(() => {});
      }

      navigation.reset({ index:0, routes:[{name:"Main"}] });

    } catch (e) {
      Alert.alert("Login failed", "Invalid email or password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.langRow}>
        {["en","fr","it"].map(l => (
          <TouchableOpacity key={l}
            onPress={() => { i18n.changeLanguage(l); AsyncStorage.setItem("nt_lang",l); }}
            style={[styles.langBtn, i18n.language===l && styles.langActive]}>
            <Text style={[styles.langText, i18n.language===l && styles.langActiveText]}>
              {l.toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.initials}>
        <Text style={styles.initialsText}>
          {branding?.name?.slice(0,2).toUpperCase() || "NR"}
        </Text>
      </View>
      <Text style={styles.company}>{branding?.name || "NEXUS RAJAN"}</Text>
      <Text style={styles.appSub}>TRACKER PRO · Employee</Text>

      <View style={styles.form}>
        <TextInput value={email} onChangeText={setEmail} placeholder={t("email")}
          placeholderTextColor="#9CA3AF" keyboardType="email-address"
          autoCapitalize="none" style={styles.input}/>
        <TextInput value={password} onChangeText={setPassword} placeholder={t("password")}
          placeholderTextColor="#9CA3AF" secureTextEntry style={styles.input}/>
        <TouchableOpacity
          style={[styles.btn, loading && { opacity:0.6 }]}
          onPress={handleLogin} disabled={loading}>
          {loading
            ? <ActivityIndicator color="#fff"/>
            : <Text style={styles.btnText}>{t("login")}</Text>
          }
        </TouchableOpacity>
      </View>

      <Text style={styles.copy}>© Copyright NEXUS RAJAN 2026 DJIBOUTI</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container:{ flex:1, backgroundColor:"#0D1F3C", alignItems:"center",
    justifyContent:"center", padding:24 },
  langRow:{ flexDirection:"row", gap:8, marginBottom:24 },
  langBtn:{ paddingHorizontal:14, paddingVertical:6, borderRadius:20,
    borderWidth:1, borderColor:"rgba(255,255,255,0.2)" },
  langActive:{ backgroundColor:"#C9963D", borderColor:"#C9963D" },
  langText:{ color:"rgba(255,255,255,0.6)", fontSize:12, fontWeight:"600" },
  langActiveText:{ color:"#fff" },
  initials:{ width:80, height:80, borderRadius:16, backgroundColor:"#C9963D",
    alignItems:"center", justifyContent:"center", marginBottom:12 },
  initialsText:{ color:"#fff", fontSize:26, fontWeight:"800" },
  company:{ color:"#C9963D", fontSize:20, fontWeight:"700", letterSpacing:1 },
  appSub:{ color:"rgba(255,255,255,0.4)", fontSize:11, marginTop:4, marginBottom:32 },
  form:{ width:"100%", gap:12 },
  input:{ height:50, backgroundColor:"rgba(255,255,255,0.08)", borderRadius:14,
    paddingHorizontal:16, color:"#fff", fontSize:15, borderWidth:1,
    borderColor:"rgba(255,255,255,0.15)" },
  btn:{ height:52, backgroundColor:"#2490EF", borderRadius:14,
    alignItems:"center", justifyContent:"center" },
  btnText:{ color:"#fff", fontWeight:"700", fontSize:16 },
  copy:{ color:"rgba(255,255,255,0.2)", fontSize:11, textAlign:"center", marginTop:32 },
});
