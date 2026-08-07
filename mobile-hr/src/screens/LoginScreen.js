// NEXUS RAJAN TRACKER HR — Login screen (shows client branding)
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import React, { useState, useEffect } from "react";
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator,
         Image, StyleSheet, Alert } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "react-i18next";
import { login } from "../services/api";

const LANGS = ["en","fr","it"];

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
    if (!email || !password) { Alert.alert("Please fill in all fields"); return; }
    setLoading(true);
    try {
      const data = await login(email, password);
      await AsyncStorage.multiSet([
        ["nt_token", data.access_token],
        ["nt_role", data.role],
        ["nt_name", data.full_name],
        ["nt_lang", data.language || "en"]
      ]);
      i18n.changeLanguage(data.language || "en");
      navigation.reset({ index:0, routes:[{name:"Main"}] });
    } catch {
      Alert.alert("Login failed", "Invalid credentials. Please try again.");
    } finally { setLoading(false); }
  };

  return (
    <View style={styles.container}>
      {/* Language row */}
      <View style={styles.langRow}>
        {LANGS.map(l => (
          <TouchableOpacity key={l} onPress={() => { i18n.changeLanguage(l); AsyncStorage.setItem("nt_lang",l); }}
            style={[styles.langBtn, i18n.language===l && styles.langActive]}>
            <Text style={[styles.langText, i18n.language===l && styles.langActiveText]}>{l.toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Client branding */}
      <View style={styles.brandBox}>
        {branding?.logo_url ? (
          <Image source={{ uri:`https://${slug}.tr.nexusrajan.dj${branding.logo_url}` }}
            style={styles.logo} resizeMode="contain"/>
        ) : (
          <View style={styles.logoFallback}>
            <Text style={styles.logoInitials}>{branding?.name?.slice(0,2).toUpperCase() || "NR"}</Text>
          </View>
        )}
        <Text style={styles.clientName}>{branding?.name || "NEXUS RAJAN"}</Text>
        <Text style={styles.appLabel}>TRACKER PRO · HR</Text>
      </View>

      {/* Form */}
      <View style={styles.form}>
        <TextInput value={email} onChangeText={setEmail} placeholder={t("email")}
          placeholderTextColor="#9CA3AF" keyboardType="email-address" autoCapitalize="none"
          style={styles.input}/>
        <TextInput value={password} onChangeText={setPassword} placeholder={t("password")}
          placeholderTextColor="#9CA3AF" secureTextEntry style={styles.input}/>
        <TouchableOpacity style={[styles.loginBtn, loading && styles.btnDisabled]}
          onPress={handleLogin} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff"/>
            : <Text style={styles.loginBtnText}>{t("login")}</Text>}
        </TouchableOpacity>
      </View>

      <Text style={styles.copyright}>{t("copyright")}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex:1, backgroundColor:"#0D1F3C", alignItems:"center", justifyContent:"center", padding:24 },
  langRow: { flexDirection:"row", gap:8, marginBottom:32 },
  langBtn: { paddingHorizontal:14, paddingVertical:6, borderRadius:20, borderWidth:1, borderColor:"rgba(255,255,255,0.2)" },
  langActive: { backgroundColor:"#C9963D", borderColor:"#C9963D" },
  langText: { color:"rgba(255,255,255,0.6)", fontSize:12, fontWeight:"600" },
  langActiveText: { color:"#fff" },
  brandBox: { alignItems:"center", marginBottom:36 },
  logo: { width:80, height:80, borderRadius:16, marginBottom:12 },
  logoFallback: { width:80, height:80, borderRadius:16, backgroundColor:"#C9963D", alignItems:"center", justifyContent:"center", marginBottom:12 },
  logoInitials: { color:"#fff", fontSize:26, fontWeight:"800" },
  clientName: { color:"#C9963D", fontSize:20, fontWeight:"700", letterSpacing:1 },
  appLabel: { color:"rgba(255,255,255,0.4)", fontSize:11, marginTop:4 },
  form: { width:"100%", gap:12, marginBottom:24 },
  input: { height:50, backgroundColor:"rgba(255,255,255,0.08)", borderRadius:14, paddingHorizontal:16, color:"#fff", fontSize:15, borderWidth:1, borderColor:"rgba(255,255,255,0.15)" },
  loginBtn: { height:52, backgroundColor:"#2490EF", borderRadius:14, alignItems:"center", justifyContent:"center", marginTop:4 },
  btnDisabled: { opacity:0.6 },
  loginBtnText: { color:"#fff", fontWeight:"700", fontSize:16 },
  copyright: { color:"rgba(255,255,255,0.2)", fontSize:11, textAlign:"center" },
});
