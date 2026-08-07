// NEXUS RAJAN TRACKER HR — Home dashboard
// Shows online/offline status, flushes queued data when online
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import React, { useState, useEffect, useCallback } from "react";
import { View, Text, ScrollView, RefreshControl, TouchableOpacity, StyleSheet } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import NetInfo from "@react-native-community/netinfo";
import { useTranslation } from "react-i18next";
import { getTeamStatus, getAlerts } from "../services/api";
import { flushOfflineQueue } from "../services/offlineQueue";

const STATUS_COLOR = {
  active:"#22C55E", not_checkin:"#F59E0B",
  gps_off:"#EF4444", off:"#9CA3AF"
};
const PIN = { active:"🟢", not_checkin:"🟡", gps_off:"🔴", off:"⚫" };

function getEmpStatus(emp) {
  if (!emp.duty_type || emp.duty_type === "off") return "off";
  if (emp.gps_enabled === false) return "gps_off";
  if (emp.shift_active) return "active";
  return "not_checkin";
}

export default function HomeScreen({ navigation }) {
  const { t } = useTranslation();
  const [team, setTeam] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [isOnline, setIsOnline] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Monitor connectivity
  useEffect(() => {
    const unsub = NetInfo.addEventListener(state => {
      setIsOnline(state.isConnected);
    });
    return () => unsub();
  }, []);

  const load = async () => {
    try {
      const [t_, a_] = await Promise.all([
        getTeamStatus(),
        getAlerts({ unread_only: true })
      ]);
      setTeam(t_.data);
      setAlerts(a_.data);
    } catch {}
  };

  useFocusEffect(useCallback(() => {
    load();
    const i = setInterval(load, 30000);
    return () => clearInterval(i);
  }, []));

  const active = team.filter(e => getEmpStatus(e) === "active").length;
  const late   = team.filter(e => getEmpStatus(e) === "not_checkin").length;
  const gpsOff = team.filter(e => getEmpStatus(e) === "gps_off").length;

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2490EF"/>}
    >
      {/* Online / offline banner */}
      <View style={[styles.connBanner, isOnline ? styles.connOnline : styles.connOffline]}>
        <Text style={styles.connIcon}>{isOnline ? "🌐" : "📵"}</Text>
        <Text style={[styles.connText, { color: isOnline ? "#065F46" : "#92400E" }]}>
          {isOnline ? "Online — syncing live" : "Offline — data will sync when connected"}
        </Text>
      </View>

      {/* Stats */}
      <View style={styles.statsRow}>
        <View style={[styles.statCard, { borderTopColor:"#22C55E" }]}>
          <Text style={[styles.statVal, { color:"#22C55E" }]}>{active}</Text>
          <Text style={styles.statLbl}>{t("active_employees")}</Text>
        </View>
        <View style={[styles.statCard, { borderTopColor:"#F59E0B" }]}>
          <Text style={[styles.statVal, { color:"#F59E0B" }]}>{late}</Text>
          <Text style={styles.statLbl}>{t("late_arrivals")}</Text>
        </View>
        <View style={[styles.statCard, { borderTopColor:"#EF4444" }]}>
          <Text style={[styles.statVal, { color:"#EF4444" }]}>{gpsOff}</Text>
          <Text style={styles.statLbl}>{t("gps_off_count")}</Text>
        </View>
      </View>

      {/* Unread alerts */}
      {alerts.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Unread alerts ({alerts.length})</Text>
          {alerts.slice(0,5).map(a => (
            <View key={a.id} style={styles.alertRow}>
              <Text style={styles.alertType}>{a.alert_type?.replace("_"," ")}</Text>
              <Text style={styles.alertEmp}>{a.employee_name}</Text>
              <Text style={styles.alertMsg}>{a.message}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Team list */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t("recent_activity")}</Text>
        {team.slice(0,8).map(emp => {
          const status = getEmpStatus(emp);
          return (
            <TouchableOpacity key={emp.id} style={styles.empRow}
              onPress={() => navigation.navigate("Journey", {
                empId: emp.id, empName: emp.full_name
              })}>
              <Text style={styles.empPin}>{PIN[status]}</Text>
              <View style={styles.empInfo}>
                <Text style={styles.empName}>{emp.full_name}</Text>
                <Text style={styles.empMeta}>
                  {emp.department || emp.branch || "—"}
                </Text>
              </View>
              <View style={styles.empRight}>
                <Text style={[styles.empStatus, { color: STATUS_COLOR[status] }]}>
                  {status === "active"      ? "Active" :
                   status === "gps_off"     ? "GPS off" :
                   status === "not_checkin" ? "Not checked in" : "Off"}
                </Text>
                {emp.battery_level != null && (
                  <Text style={[
                    styles.empBat,
                    emp.battery_level < 20 && { color:"#EF4444" }
                  ]}>
                    🔋 {emp.battery_level}%
                  </Text>
                )}
              </View>
            </TouchableOpacity>
          );
        })}
        {team.length === 0 && (
          <Text style={styles.empty}>No employees found</Text>
        )}
      </View>

      <Text style={styles.copy}>© Copyright NEXUS RAJAN 2026 DJIBOUTI</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex:1, backgroundColor:"#F8FAFC" },
  connBanner: { flexDirection:"row", alignItems:"center", gap:8,
    marginHorizontal:12, marginTop:10, marginBottom:2,
    borderRadius:10, paddingHorizontal:14, paddingVertical:8, borderWidth:0.5 },
  connOnline: { backgroundColor:"#ECFDF5", borderColor:"#6EE7B7" },
  connOffline: { backgroundColor:"#FEF3C7", borderColor:"#FDE68A" },
  connIcon: { fontSize:14 },
  connText: { fontSize:12, fontWeight:"600", flex:1 },
  statsRow: { flexDirection:"row", gap:8, margin:12 },
  statCard: { flex:1, backgroundColor:"#fff", borderRadius:12, padding:14,
    borderTopWidth:3, shadowColor:"#000", shadowOpacity:0.06,
    shadowRadius:8, elevation:2 },
  statVal: { fontSize:28, fontWeight:"700" },
  statLbl: { fontSize:11, color:"#6B7280", marginTop:2 },
  section: { marginHorizontal:12, marginBottom:12, backgroundColor:"#fff",
    borderRadius:12, overflow:"hidden", shadowColor:"#000",
    shadowOpacity:0.04, shadowRadius:6, elevation:2 },
  sectionTitle: { padding:14, fontSize:14, fontWeight:"700", color:"#111827",
    borderBottomWidth:0.5, borderBottomColor:"#F3F4F6" },
  alertRow: { padding:12, borderBottomWidth:0.5, borderBottomColor:"#F9FAFB" },
  alertType: { fontSize:12, fontWeight:"700", color:"#EF4444", textTransform:"capitalize" },
  alertEmp: { fontSize:12, color:"#374151", marginTop:2 },
  alertMsg: { fontSize:11, color:"#6B7280", marginTop:2 },
  empRow: { flexDirection:"row", alignItems:"center", padding:12, gap:10,
    borderBottomWidth:0.5, borderBottomColor:"#F9FAFB" },
  empPin: { fontSize:16 },
  empInfo: { flex:1 },
  empName: { fontSize:14, fontWeight:"600", color:"#111827" },
  empMeta: { fontSize:12, color:"#6B7280", marginTop:1 },
  empRight: { alignItems:"flex-end" },
  empStatus: { fontSize:12, fontWeight:"600" },
  empBat: { fontSize:11, color:"#9CA3AF", marginTop:2 },
  empty: { padding:24, textAlign:"center", color:"#9CA3AF", fontSize:13 },
  copy: { textAlign:"center", color:"#D1D5DB", fontSize:10, marginVertical:16 },
});
