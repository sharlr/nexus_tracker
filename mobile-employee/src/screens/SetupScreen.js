// NEXUS RAJAN TRACKER EMPLOYEE — One-time setup (same as HR app)
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet, Alert } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "react-i18next";
import { getTenantBranding } from "../services/api";

export default function SetupScreen({ navigation }) {
  const { t, i18n } = useTranslation();
  const [subdomain, setSubdomain] = useState("");
  const [loading, setLoading] = useState(false);
  const [branding, setBranding] = useState(null);

  const handleConnect = async () => {
    const slug = subdomain.trim().toLowerCase();
    if (!slug) { Alert.alert("Enter a subdomain"); return; }
    setLoading(true);
    try {
      const info = await getTenantBranding(slug);
      setBranding(info);
      await AsyncStorage.multiSet([["nt_slug",slug],["nt_branding",JSON.stringify(info)]]);
    } catch { Alert.alert("Error","Cannot connect. Check the subdomain."); }
    finally { setLoading(false); }
  };

  return (
    <View style={styles.container}>
      {["en","fr","it"].map(l => (
        <TouchableOpacity key={l} onPress={() => i18n.changeLanguage(l)}
          style={{ marginHorizontal:4, padding:8 }}>
          <Text style={{ color: i18n.language===l?"#C9963D":"#fff" }}>{l.toUpperCase()}</Text>
        </TouchableOpacity>
      ))}
      <Text style={styles.title}>NEXUS RAJAN{`\n`}EMPLOYEE APP</Text>
      {!branding ? (<>
        <TextInput value={subdomain} onChangeText={setSubdomain} placeholder="company-subdomain"
          placeholderTextColor="#666" autoCapitalize="none" style={styles.input}/>
        <TouchableOpacity style={styles.btn} onPress={handleConnect} disabled={loading}>
          {loading?<ActivityIndicator color="#fff"/>:<Text style={styles.btnText}>Connect</Text>}
        </TouchableOpacity>
      </>) : (<>
        <Text style={{ color:"#C9963D",fontSize:20,fontWeight:"700",marginVertical:16 }}>{branding.name}</Text>
        <TouchableOpacity style={styles.btn}
          onPress={() => navigation.reset({ index:0, routes:[{name:"Login"}] })}>
          <Text style={styles.btnText}>Continue →</Text>
        </TouchableOpacity>
      </>)}
      <Text style={styles.copy}>© Copyright NEXUS RAJAN 2026 DJIBOUTI</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container:{ flex:1,backgroundColor:"#0D1F3C",alignItems:"center",justifyContent:"center",padding:24,flexDirection:"column"},
  title:{ color:"#C9963D",fontSize:22,fontWeight:"800",textAlign:"center",marginBottom:32,lineHeight:32 },
  input:{ width:"100%",height:50,backgroundColor:"rgba(255,255,255,0.1)",borderRadius:12,
    paddingHorizontal:16,color:"#fff",fontSize:15,marginBottom:12,
    borderWidth:1,borderColor:"rgba(255,255,255,0.2)" },
  btn:{ width:"100%",height:50,backgroundColor:"#2490EF",borderRadius:14,
    alignItems:"center",justifyContent:"center" },
  btnText:{ color:"#fff",fontWeight:"700",fontSize:16 },
  copy:{ color:"rgba(255,255,255,0.2)",fontSize:11,textAlign:"center",marginTop:32 },
});
