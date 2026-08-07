// NEXUS RAJAN TRACKER EMPLOYEE — Home screen
// Shows duty window, shift status, GPS tracking state, online/offline
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import React, { useState, useCallback } from "react";
import {
  View, Text, ScrollView, RefreshControl, StyleSheet
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import NetInfo from "@react-native-community/netinfo";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "react-i18next";
import { getTodayShift } from "../services/api";
import { flushOfflineQueue } from "../services/offlineQueue";
import { sendPing } from "../services/api";

export default function HomeScreen() {
  const { t } = useTranslation();
  const [shift, setShift] = useState(null);
  const [duty, setDuty] = useState(null);
  const [name, setName] = useState("");
  const [isOnline, setIsOnline] = useState(true);
  const [queueCount, setQueueCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const [[,n],[,d]] = await AsyncStorage.multiGet(["nt_name","nt_duty_today"]);
      setName(n || "");
      if (d) setDuty(JSON.parse(d));
      const r = await getTodayShift();
      setShift(r.data);
    } catch {}

    // Check offline queue size
    try {
      const raw = await AsyncStorage.getItem("nt_offline_queue");
      const q = raw ? JSON.parse(raw) : [];
      setQueueCount(q.length);
    } catch {}
  };

  useFocusEffect(useCallback(() => {
    load();
    // Monitor connectivity
    const unsub = NetInfo.addEventListener(async (state) => {
      setIsOnline(state.isConnected);
      if (state.isConnected) {
        // Flush offline queue when we come back online
        flushOfflineQueue(sendPing).then(() => {
          AsyncStorage.getItem("nt_offline_queue").then(raw => {
            setQueueCount(raw ? JSON.parse(raw).length : 0);
          });
        }).catch(() => {});
      }
    });
    return () => unsub();
  }, []));

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const inDuty = duty && duty.duty_type !== "off" && duty.start_time;

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2490EF"/>}
    >
      {/* Connectivity status */}
      <View style={[styles.connBanner, isOnline ? styles.connOnline : styles.connOffline]}>
        <Text style={styles.connIcon}>{isOnline ? "🌐" : "📵"}</Text>
        <View style={{ flex:1 }}>
          <Text style={[styles.connText, { color: isOnline ? "#065F46" : "#92400E" }]}>
            {isOnline ? "Online — GPS pings syncing live" : "Offline — pings saved locally"}
          </Text>
          {!isOnline && queueCount > 0 && (
            <Text style={styles.connSub}>
              {queueCount} ping(s) queued — will upload when connected
            </Text>
          )}
          {isOnline && queueCount > 0 && (
            <Text style={styles.connSub}>
              Uploading {queueCount} offline ping(s)...
            </Text>
          )}
        </View>
      </View>

      {/* GPS tracking status banner */}
      <View style={[styles.banner, inDuty ? styles.bannerGreen : styles.bannerGray]}>
        <Text style={styles.bannerIcon}>{inDuty ? "📡" : "⏸️"}</Text>
        <View style={styles.bannerText}>
          <Text style={[styles.bannerTitle, { color: inDuty ? "#065F46" : "#374151" }]}>
            {inDuty ? t("gps_tracking") + " — Active" : t("outside_duty")}
          </Text>
          {duty && (
            <Text style={styles.bannerSub}>
              Duty: {duty.start_time} → {duty.end_time}
              {inDuty ? "  |  Recording now" : "  |  GPS paused"}
            </Text>
          )}
        </View>
      </View>

      {/* Shift card */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Today's shift</Text>
        {shift ? (<>
          <View style={styles.shiftRow}>
            <Text style={styles.shiftLabel}>Check-in</Text>
            <Text style={styles.shiftVal}>
              {shift.checked_in_at?.slice(11,16) || "—"}
            </Text>
          </View>
          <View style={styles.shiftRow}>
            <Text style={styles.shiftLabel}>Check-out</Text>
            <Text style={styles.shiftVal}>
              {shift.checked_out_at?.slice(11,16) || "—"}
            </Text>
          </View>
          <View style={styles.shiftRow}>
            <Text style={styles.shiftLabel}>Distance</Text>
            <Text style={styles.shiftVal}>{shift.total_km || 0} km</Text>
          </View>
          {shift.is_active && (
            <View style={styles.activeChip}>
              <Text style={styles.activeChipText}>● Shift active</Text>
            </View>
          )}
        </>) : (
          <Text style={styles.noShift}>No shift today yet</Text>
        )}
      </View>

      {/* Early checkout note */}
      {shift?.checked_out_at && inDuty && (
        <View style={styles.noteBanner}>
          <Text style={styles.noteText}>
            ⚠️ {t("early_checkout_note")}
          </Text>
        </View>
      )}

      <Text style={styles.greeting}>Good day, {name} 👋</Text>
      <Text style={styles.copy}>© Copyright NEXUS RAJAN 2026 DJIBOUTI</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex:1, backgroundColor:"#F8FAFC" },
  connBanner: { flexDirection:"row", alignItems:"flex-start", gap:8,
    marginHorizontal:12, marginTop:10, marginBottom:2,
    borderRadius:10, paddingHorizontal:14, paddingVertical:8, borderWidth:0.5 },
  connOnline: { backgroundColor:"#ECFDF5", borderColor:"#6EE7B7" },
  connOffline: { backgroundColor:"#FEF3C7", borderColor:"#FDE68A" },
  connIcon: { fontSize:14, marginTop:1 },
  connText: { fontSize:12, fontWeight:"600" },
  connSub: { fontSize:11, color:"#92400E", marginTop:2 },
  banner: { flexDirection:"row", alignItems:"center", margin:12,
    borderRadius:14, padding:14, gap:12, borderWidth:1 },
  bannerGreen: { backgroundColor:"#ECFDF5", borderColor:"#6EE7B7" },
  bannerGray:  { backgroundColor:"#F9FAFB", borderColor:"#E5E7EB" },
  bannerIcon: { fontSize:28 },
  bannerText: { flex:1 },
  bannerTitle: { fontSize:15, fontWeight:"700" },
  bannerSub: { fontSize:12, color:"#6B7280", marginTop:2 },
  card: { backgroundColor:"#fff", margin:12, marginTop:0, borderRadius:14, padding:16,
    shadowColor:"#000", shadowOpacity:0.04, shadowRadius:6, elevation:2 },
  cardTitle: { fontSize:14, fontWeight:"700", color:"#111827", marginBottom:12 },
  shiftRow: { flexDirection:"row", justifyContent:"space-between", paddingVertical:8,
    borderBottomWidth:0.5, borderBottomColor:"#F3F4F6" },
  shiftLabel: { fontSize:13, color:"#6B7280" },
  shiftVal: { fontSize:13, fontWeight:"600", color:"#111827" },
  activeChip: { marginTop:12, backgroundColor:"#DCFCE7", borderRadius:8,
    padding:8, alignItems:"center" },
  activeChipText: { color:"#16A34A", fontWeight:"700", fontSize:13 },
  noShift: { textAlign:"center", color:"#9CA3AF", fontSize:13, paddingVertical:8 },
  noteBanner: { marginHorizontal:12, backgroundColor:"#FEF3C7", borderRadius:10,
    padding:12, borderWidth:1, borderColor:"#FDE68A" },
  noteText: { fontSize:12, color:"#92400E" },
  greeting: { textAlign:"center", fontSize:16, color:"#374151",
    fontWeight:"600", marginTop:16 },
  copy: { textAlign:"center", color:"#D1D5DB", fontSize:10, marginVertical:16 },
});
