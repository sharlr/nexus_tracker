// NEXUS RAJAN TRACKER HR — Live team overview
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import React, { useState, useCallback } from "react";
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, StyleSheet } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { getTeamStatus } from "../services/api";

const STATUS_COLORS = { active:"#22C55E", not_checkin:"#F59E0B", gps_off:"#EF4444", off:"#9CA3AF" };
function getStatus(emp) {
  if (!emp.duty_type || emp.duty_type==="off") return "off";
  if (emp.gps_enabled===false) return "gps_off";
  if (emp.shift_active) return "active";
  return "not_checkin";
}

export default function TeamScreen() {
  const { t } = useTranslation();
  const nav = useNavigation();
  const [team, setTeam] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const load = async () => { try { const r = await getTeamStatus(); setTeam(r.data); } catch {} };
  useFocusEffect(useCallback(() => { load(); const i = setInterval(load,30000); return ()=>clearInterval(i); },[]));
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  return (
    <ScrollView style={styles.container} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2490EF"/>}>
      <Text style={styles.subtitle}>{team.length} field employees · updates every 30s</Text>
      {team.map(emp => {
        const status = getStatus(emp);
        return (
          <TouchableOpacity key={emp.id} style={styles.empCard}
            onPress={() => nav.navigate("Journey", { empId:emp.id, empName:emp.full_name })}>
            <View style={[styles.statusDot, {backgroundColor: STATUS_COLORS[status]}]}/>
            <View style={styles.info}>
              <Text style={styles.name}>{emp.full_name}</Text>
              <Text style={styles.meta}>{emp.department || emp.branch || "—"}
                {emp.duty_type !== "off" && emp.start_time ? ` · ${emp.start_time}–${emp.end_time}` : ""}
              </Text>
            </View>
            <View style={styles.right}>
              <Text style={[styles.statusLabel, {color: STATUS_COLORS[status]}]}>
                {status === "active" ? "Active" : status==="gps_off" ? "GPS off" :
                 status==="not_checkin" ? "No check-in" : "Off"}
              </Text>
              {emp.battery_level != null && (
                <Text style={[styles.bat, emp.battery_level<20 && {color:"#EF4444"}]}>🔋 {emp.battery_level}%</Text>
              )}
              {emp.visits_today > 0 && <Text style={styles.visits}>{emp.visits_today} visit(s)</Text>}
            </View>
          </TouchableOpacity>
        );
      })}
      <Text style={styles.copy}>© Copyright NEXUS RAJAN 2026 DJIBOUTI</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex:1, backgroundColor:"#F8FAFC" },
  subtitle: { fontSize:12, color:"#9CA3AF", textAlign:"center", paddingVertical:10 },
  empCard: { flexDirection:"row", alignItems:"center", marginHorizontal:12, marginBottom:6,
    backgroundColor:"#fff", borderRadius:12, padding:14, gap:12,
    shadowColor:"#000",shadowOpacity:0.04,shadowRadius:6,elevation:2 },
  statusDot: { width:12, height:12, borderRadius:6 },
  info: { flex:1 },
  name: { fontSize:15, fontWeight:"600", color:"#111827" },
  meta: { fontSize:12, color:"#6B7280", marginTop:2 },
  right: { alignItems:"flex-end" },
  statusLabel: { fontSize:13, fontWeight:"700" },
  bat: { fontSize:11, color:"#9CA3AF", marginTop:2 },
  visits: { fontSize:11, color:"#2490EF", marginTop:2 },
  copy: { textAlign:"center", color:"#D1D5DB", fontSize:10, marginVertical:16 },
});
