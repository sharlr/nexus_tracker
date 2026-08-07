// NEXUS RAJAN TRACKER PRO — Initial setup password guard
// Shows on very first launch. Blocks access without the setup password.
// Setup password: SetupNexusRajan
// Uninstall guard password: UninstallApp
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import React, { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, KeyboardAvoidingView, Platform
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const SETUP_PASSWORD = "SetupNexusRajan";
const UNINSTALL_PASSWORD = "UninstallApp";

export default function SetupGuardScreen({ onAuthorized }) {
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [shake, setShake] = useState(false);

  const handleSubmit = async () => {
    if (!password.trim()) return;
    setLoading(true);

    if (password === SETUP_PASSWORD) {
      await AsyncStorage.setItem("nt_setup_authorized", "true");
      onAuthorized();
    } else if (password === UNINSTALL_PASSWORD) {
      // Show uninstall instructions and clear all data
      Alert.alert(
        "Uninstall Authorized",
        "All app data will now be cleared.\n\nAfter confirming, you may uninstall this app from your device settings.",
        [
          {
            text: "Clear data & exit",
            style: "destructive",
            onPress: async () => {
              await AsyncStorage.clear();
              Alert.alert("Done", "All data cleared. You can now uninstall the app.");
            }
          },
          { text: "Cancel", style: "cancel" }
        ]
      );
    } else {
      setLoading(false);
      setPassword("");
      Alert.alert("Access Denied", "Incorrect password. Please contact your NEXUS RAJAN administrator.");
      return;
    }
    setLoading(false);
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={styles.inner}>
        <View style={styles.logoBox}>
          <Text style={styles.logo}>🔒</Text>
        </View>

        <Text style={styles.title}>NEXUS RAJAN</Text>
        <Text style={styles.subtitle}>TRACKER PRO</Text>
        <Text style={styles.instruction}>
          This application is protected.{"
"}
          Enter the setup password provided by your administrator to continue.
        </Text>

        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="Enter setup password"
          placeholderTextColor="#555"
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
          onSubmitEditing={handleSubmit}
          returnKeyType="done"
        />

        <TouchableOpacity
          style={[styles.btn, loading && styles.btnDisabled]}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.btnText}>Continue</Text>
          }
        </TouchableOpacity>

        <Text style={styles.hint}>
          Contact NEXUS RAJAN if you need access.
        </Text>

        <Text style={styles.copy}>© Copyright NEXUS RAJAN 2026 DJIBOUTI</Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex:1, backgroundColor:"#0D1F3C" },
  inner: { flex:1, alignItems:"center", justifyContent:"center", padding:28 },
  logoBox: { width:90, height:90, borderRadius:45, backgroundColor:"rgba(201,150,61,0.15)",
    borderWidth:2, borderColor:"#C9963D", alignItems:"center", justifyContent:"center", marginBottom:20 },
  logo: { fontSize:36 },
  title: { color:"#C9963D", fontSize:26, fontWeight:"800", letterSpacing:3 },
  subtitle: { color:"rgba(255,255,255,0.5)", fontSize:13, letterSpacing:2, marginTop:4, marginBottom:28 },
  instruction: { color:"rgba(255,255,255,0.6)", fontSize:14, textAlign:"center",
    lineHeight:22, marginBottom:28 },
  input: { width:"100%", height:52, backgroundColor:"rgba(255,255,255,0.08)",
    borderRadius:14, paddingHorizontal:18, color:"#fff", fontSize:16,
    borderWidth:1.5, borderColor:"rgba(255,255,255,0.15)", marginBottom:14,
    letterSpacing:2 },
  btn: { width:"100%", height:52, backgroundColor:"#C9963D", borderRadius:14,
    alignItems:"center", justifyContent:"center" },
  btnDisabled: { opacity:0.6 },
  btnText: { color:"#fff", fontWeight:"800", fontSize:16 },
  hint: { color:"rgba(255,255,255,0.25)", fontSize:12, textAlign:"center", marginTop:20 },
  copy: { color:"rgba(255,255,255,0.15)", fontSize:10, textAlign:"center",
    position:"absolute", bottom:24 },
});
