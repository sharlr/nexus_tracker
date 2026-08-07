// NEXUS RAJAN TRACKER HR — Profile & preferences
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import React, { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Alert } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";

const LANGS = ["en","fr","it"];

export default function ProfileScreen() {
  const { t, i18n } = useTranslation();
  const nav = useNavigation();
  const [name, setName] = useState("");
  const [role, setRole] = useState("");

  useEffect(() => {
    AsyncStorage.multiGet(["nt_name","nt_role"]).then(([[,n],[,r]]) => {
      setName(n||""); setRole(r||"");
    });
  }, []);

  const changeLang = async (l) => {
    await i18n.changeLanguage(l);
    await AsyncStorage.setItem("nt_lang", l);
  };

  const signOut = () => {
    Alert.alert("Sign out", "Are you sure?", [
      { text:"Cancel", style:"cancel" },
      { text:"Sign out", style:"destructive", onPress: async () => {
        await AsyncStorage.multiRemove(["nt_token","nt_role","nt_name"]);
        nav.reset({ index:0, routes:[{name:"Login"}] });
      }}
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.avatarBox}>
        <View style={styles.avatar}>
          <Text style={styles.avatarInitials}>{name?.slice(0,2).toUpperCase() || "HR"}</Text>
        </View>
        <Text style={styles.name}>{name || "HR User"}</Text>
        <Text style={styles.role}>{role}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t("language")}</Text>
        <View style={styles.langRow}>
          {LANGS.map(l => (
            <TouchableOpacity key={l} onPress={() => changeLang(l)}
              style={[styles.langBtn, i18n.language===l && styles.langActive]}>
              <Text style={[styles.langText, i18n.language===l && styles.langTextActive]}>
                {l==="en"?"English":l==="fr"?"Français":"Italiano"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <TouchableOpacity style={styles.signOutBtn} onPress={signOut}>
        <Text style={styles.signOutText}>{t("sign_out")}</Text>
      </TouchableOpacity>
      <Text style={styles.copy}>© Copyright NEXUS RAJAN 2026 DJIBOUTI</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex:1, backgroundColor:"#F8FAFC", padding:16 },
  avatarBox: { alignItems:"center", paddingVertical:24, marginBottom:16,
    backgroundColor:"#fff", borderRadius:16, shadowColor:"#000",shadowOpacity:0.04,shadowRadius:6,elevation:2 },
  avatar: { width:72, height:72, borderRadius:36, backgroundColor:"#0D1F3C",
    alignItems:"center", justifyContent:"center", marginBottom:12 },
  avatarInitials: { color:"#C9963D", fontSize:22, fontWeight:"800" },
  name: { fontSize:18, fontWeight:"700", color:"#111827" },
  role: { fontSize:13, color:"#6B7280", marginTop:4, textTransform:"capitalize" },
  card: { backgroundColor:"#fff", borderRadius:16, padding:16, marginBottom:12,
    shadowColor:"#000",shadowOpacity:0.04,shadowRadius:6,elevation:2 },
  cardTitle: { fontSize:13, fontWeight:"700", color:"#374151", marginBottom:12,
    textTransform:"uppercase", letterSpacing:0.5 },
  langRow: { gap:8 },
  langBtn: { paddingVertical:12, paddingHorizontal:16, borderRadius:10, borderWidth:1,
    borderColor:"#E5E7EB", marginBottom:6 },
  langActive: { backgroundColor:"#EFF6FF", borderColor:"#2490EF" },
  langText: { fontSize:14, color:"#6B7280", fontWeight:"500" },
  langTextActive: { color:"#2490EF", fontWeight:"700" },
  signOutBtn: { height:50, backgroundColor:"#FEF2F2", borderRadius:14, borderWidth:1,
    borderColor:"#FCA5A5", alignItems:"center", justifyContent:"center", marginTop:8 },
  signOutText: { color:"#EF4444", fontWeight:"700", fontSize:16 },
  copy: { textAlign:"center", color:"#D1D5DB", fontSize:10, textAlign:"center", marginTop:24 },
});
