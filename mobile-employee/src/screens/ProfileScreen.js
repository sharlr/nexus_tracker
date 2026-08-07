// NEXUS RAJAN TRACKER EMPLOYEE — Profile
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import React, { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Alert } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { stopGPSTracking } from "../tasks/gpsTask";

export default function ProfileScreen() {
  const { t, i18n } = useTranslation();
  const nav = useNavigation();
  const [name, setName] = useState(""); const [role, setRole] = useState("");
  useEffect(() => {
    AsyncStorage.multiGet(["nt_name","nt_role"]).then(([[,n],[,r]]) => { setName(n||""); setRole(r||""); });
  }, []);

  const changeLang = async (l) => { await i18n.changeLanguage(l); await AsyncStorage.setItem("nt_lang",l); };

  const signOut = () => Alert.alert("Sign out","Stop tracking and sign out?", [
    { text:"Cancel",style:"cancel" },
    { text:"Sign out",style:"destructive", onPress: async () => {
      await stopGPSTracking();
      await AsyncStorage.multiRemove(["nt_token","nt_role","nt_name","nt_duty_today"]);
      nav.reset({ index:0, routes:[{name:"Login"}] });
    }}
  ]);

  return (
    <View style={styles.container}>
      <View style={styles.avatarBox}>
        <View style={styles.avatar}>
          <Text style={styles.initials}>{name?.slice(0,2).toUpperCase()||"EMP"}</Text>
        </View>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.role}>{role}</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t("language")}</Text>
        {[["en","English"],["fr","Français"],["it","Italiano"]].map(([l,label]) => (
          <TouchableOpacity key={l} onPress={() => changeLang(l)}
            style={[styles.langBtn, i18n.language===l && styles.langActive]}>
            <Text style={[styles.langText, i18n.language===l && styles.langActiveText]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <TouchableOpacity style={styles.signOutBtn} onPress={signOut}>
        <Text style={styles.signOutText}>{t("sign_out")}</Text>
      </TouchableOpacity>
      <Text style={styles.copy}>© Copyright NEXUS RAJAN 2026 DJIBOUTI</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container:{flex:1,backgroundColor:"#F8FAFC",padding:16},
  avatarBox:{alignItems:"center",paddingVertical:24,backgroundColor:"#fff",borderRadius:16,marginBottom:12,
    shadowColor:"#000",shadowOpacity:0.04,shadowRadius:6,elevation:2},
  avatar:{width:72,height:72,borderRadius:36,backgroundColor:"#0D1F3C",
    alignItems:"center",justifyContent:"center",marginBottom:12},
  initials:{color:"#C9963D",fontSize:22,fontWeight:"800"},
  name:{fontSize:18,fontWeight:"700",color:"#111827"},
  role:{fontSize:13,color:"#6B7280",marginTop:4,textTransform:"capitalize"},
  card:{backgroundColor:"#fff",borderRadius:16,padding:16,marginBottom:12,
    shadowColor:"#000",shadowOpacity:0.04,shadowRadius:6,elevation:2},
  cardTitle:{fontSize:13,fontWeight:"700",color:"#374151",marginBottom:10,
    textTransform:"uppercase",letterSpacing:0.5},
  langBtn:{paddingVertical:12,paddingHorizontal:16,borderRadius:10,
    borderWidth:1,borderColor:"#E5E7EB",marginBottom:6},
  langActive:{backgroundColor:"#EFF6FF",borderColor:"#2490EF"},
  langText:{fontSize:14,color:"#6B7280",fontWeight:"500"},
  langActiveText:{color:"#2490EF",fontWeight:"700"},
  signOutBtn:{height:50,backgroundColor:"#FEF2F2",borderRadius:14,borderWidth:1,
    borderColor:"#FCA5A5",alignItems:"center",justifyContent:"center"},
  signOutText:{color:"#EF4444",fontWeight:"700",fontSize:16},
  copy:{textAlign:"center",color:"#D1D5DB",fontSize:10,textAlign:"center",marginTop:24},
});
