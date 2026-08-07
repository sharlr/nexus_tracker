// NEXUS RAJAN TRACKER HR — One-time tenant setup
// User enters subdomain once; app locks to that tenant forever
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator,
         Image, StyleSheet, Alert, ScrollView } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "react-i18next";
import { getTenantBranding } from "../services/api";

const LANGS = ["en","fr","it"];

export default function SetupScreen({ navigation }) {
  const { t, i18n } = useTranslation();
  const [subdomain, setSubdomain] = useState("");
  const [loading, setLoading] = useState(false);
  const [branding, setBranding] = useState(null);

  const handleConnect = async () => {
    const slug = subdomain.trim().toLowerCase().replace(/\.tr\.nexusrajan\.dj.*/,"");
    if (!slug) { Alert.alert("Please enter a subdomain"); return; }
    setLoading(true);
    try {
      const info = await getTenantBranding(slug);
      setBranding(info);
      await AsyncStorage.setItem("nt_slug", slug);
      await AsyncStorage.setItem("nt_branding", JSON.stringify(info));
    } catch {
      Alert.alert("Error", "Could not connect to that workspace. Check the subdomain and try again.");
    } finally { setLoading(false); }
  };

  const handleConfirm = () => navigation.reset({ index:0, routes:[{name:"Login"}] });

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Language picker */}
      <View style={styles.langRow}>
        {LANGS.map(l => (
          <TouchableOpacity key={l} onPress={() => { i18n.changeLanguage(l); AsyncStorage.setItem("nt_lang",l); }}
            style={[styles.langBtn, i18n.language===l && styles.langActive]}>
            <Text style={[styles.langText, i18n.language===l && styles.langActiveText]}>{l.toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* NEXUS RAJAN branding */}
      <View style={styles.brandBox}>
        <Text style={styles.appName}>NEXUS RAJAN</Text>
        <Text style={styles.appSub}>TRACKER PRO · HR App</Text>
      </View>

      {/* Client branding preview */}
      {branding ? (
        <View style={styles.clientBox}>
          {branding.logo_url ? (
            <Image source={{ uri: `https://${subdomain}.tr.nexusrajan.dj${branding.logo_url}` }}
              style={styles.clientLogo} resizeMode="contain"/>
          ) : (
            <View style={styles.clientLogoFallback}>
              <Text style={styles.clientLogoText}>{branding.name?.slice(0,2).toUpperCase()}</Text>
            </View>
          )}
          <Text style={styles.clientName}>{branding.name}</Text>
          <Text style={styles.clientSlug}>{subdomain}.tr.nexusrajan.dj</Text>
          <TouchableOpacity style={styles.confirmBtn} onPress={handleConfirm}>
            <Text style={styles.confirmBtnText}>Sign in to {branding.name} →</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.formBox}>
          <Text style={styles.label}>{t("enter_subdomain")}</Text>
          <Text style={styles.hint}>{t("subdomain_hint")}</Text>
          <TextInput
            value={subdomain}
            onChangeText={setSubdomain}
            placeholder="alphacorp"
            placeholderTextColor="#9CA3AF"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={styles.input}
          />
          <Text style={styles.urlPreview}>
            {subdomain ? `https://${subdomain}.tr.nexusrajan.dj` : "https://[subdomain].tr.nexusrajan.dj"}
          </Text>
          <TouchableOpacity style={[styles.connectBtn, loading && styles.btnDisabled]}
            onPress={handleConnect} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff"/> : <Text style={styles.connectBtnText}>{t("connect")}</Text>}
          </TouchableOpacity>
        </View>
      )}

      <Text style={styles.copyright}>© Copyright NEXUS RAJAN 2026 DJIBOUTI</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow:1, backgroundColor:"#0D1F3C", alignItems:"center",
    justifyContent:"center", padding:24 },
  langRow: { flexDirection:"row", gap:8, marginBottom:32 },
  langBtn: { paddingHorizontal:14, paddingVertical:6, borderRadius:20,
    borderWidth:1, borderColor:"rgba(255,255,255,0.2)" },
  langActive: { backgroundColor:"#C9963D", borderColor:"#C9963D" },
  langText: { color:"rgba(255,255,255,0.6)", fontSize:12, fontWeight:"600" },
  langActiveText: { color:"#fff" },
  brandBox: { alignItems:"center", marginBottom:32 },
  appName: { color:"#C9963D", fontSize:24, fontWeight:"800", letterSpacing:2 },
  appSub: { color:"rgba(255,255,255,0.5)", fontSize:13, marginTop:4 },
  formBox: { width:"100%", backgroundColor:"rgba(255,255,255,0.07)", borderRadius:16,
    padding:20, marginBottom:24 },
  label: { color:"#fff", fontSize:15, fontWeight:"600", marginBottom:6 },
  hint: { color:"rgba(255,255,255,0.5)", fontSize:12, marginBottom:14 },
  input: { backgroundColor:"rgba(255,255,255,0.1)", borderRadius:12, height:48,
    paddingHorizontal:16, color:"#fff", fontSize:15, borderWidth:1,
    borderColor:"rgba(255,255,255,0.2)", marginBottom:8 },
  urlPreview: { color:"rgba(255,255,255,0.3)", fontSize:11, marginBottom:16 },
  connectBtn: { height:50, backgroundColor:"#C9963D", borderRadius:14,
    alignItems:"center", justifyContent:"center" },
  btnDisabled: { opacity:0.6 },
  connectBtnText: { color:"#fff", fontWeight:"700", fontSize:16 },
  clientBox: { width:"100%", backgroundColor:"rgba(255,255,255,0.07)", borderRadius:16,
    padding:20, alignItems:"center", marginBottom:24 },
  clientLogo: { width:80, height:80, borderRadius:12, marginBottom:12 },
  clientLogoFallback: { width:80, height:80, borderRadius:12, backgroundColor:"#C9963D",
    alignItems:"center", justifyContent:"center", marginBottom:12 },
  clientLogoText: { color:"#fff", fontSize:22, fontWeight:"800" },
  clientName: { color:"#fff", fontSize:18, fontWeight:"700", marginBottom:4 },
  clientSlug: { color:"rgba(255,255,255,0.4)", fontSize:12, marginBottom:20 },
  confirmBtn: { width:"100%", height:50, backgroundColor:"#2490EF", borderRadius:14,
    alignItems:"center", justifyContent:"center" },
  confirmBtnText: { color:"#fff", fontWeight:"700", fontSize:15 },
  copyright: { color:"rgba(255,255,255,0.2)", fontSize:11, textAlign:"center", marginTop:8 },
});
