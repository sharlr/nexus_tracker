// NEXUS RAJAN TRACKER HR — Notification settings
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import React, { useState, useEffect } from "react";
import { View, Text, Switch, ScrollView, TouchableOpacity, StyleSheet, Alert } from "react-native";
import { useTranslation } from "react-i18next";
import { getHRSettings, saveHRSettings, listEmployees, getMonitoredEmployees, setMonitoredEmployees } from "../services/api";
import toast from "react-native-toast-message";

export default function NotifSettingsScreen() {
  const { t } = useTranslation();
  const [settings, setSettings] = useState({
    notif_checkin:true, notif_checkout:true, notif_left_office:true,
    notif_arrival_client:true, notif_departure_client:false,
    notif_task_complete:true, notif_material_delivery:true
  });
  const [employees, setEmployees] = useState([]);
  const [monitored, setMonitored] = useState([]);
  const [monitorAll, setMonitorAll] = useState(true);

  useEffect(() => {
    getHRSettings().then(r => setSettings(r.data)).catch(()=>{});
    listEmployees({ role:"field_employee" }).then(r => setEmployees(r.data)).catch(()=>{});
    getMonitoredEmployees().then(r => {
      setMonitored(r.data.map(e=>e.id));
      setMonitorAll(r.data.length === 0);
    }).catch(()=>{});
  }, []);

  const save = async () => {
    try {
      await saveHRSettings(settings);
      if (!monitorAll) await setMonitoredEmployees(monitored);
      else await setMonitoredEmployees([]);
      Alert.alert("Saved","Notification settings updated.");
    } catch { Alert.alert("Error","Could not save settings."); }
  };

  const TOGGLES = [
    ["notif_checkin", t("checkin_notif")],
    ["notif_checkout", t("checkout_notif")],
    ["notif_left_office", t("left_office")],
    ["notif_arrival_client", t("arrival_client")],
    ["notif_departure_client", t("departure_client")],
    ["notif_task_complete", t("task_complete")],
    ["notif_material_delivery", t("material_delivery")],
  ];

  return (
    <ScrollView style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Event notifications</Text>
        {TOGGLES.map(([key, label]) => (
          <View key={key} style={styles.row}>
            <Text style={styles.rowLabel}>{label}</Text>
            <Switch value={settings[key]} onValueChange={v => setSettings({...settings,[key]:v})}
              trackColor={{false:"#E5E7EB",true:"#BFDBFE"}} thumbColor={settings[key]?"#2490EF":"#9CA3AF"}/>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>{t("monitor_employees")}</Text>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>{t("all_employees")}</Text>
          <Switch value={monitorAll} onValueChange={setMonitorAll}
            trackColor={{false:"#E5E7EB",true:"#BFDBFE"}} thumbColor={monitorAll?"#2490EF":"#9CA3AF"}/>
        </View>
        {!monitorAll && employees.map(emp => (
          <View key={emp.id} style={styles.row}>
            <Text style={styles.rowLabel}>{emp.full_name}</Text>
            <Switch value={monitored.includes(emp.id)}
              onValueChange={v => setMonitored(v ? [...monitored,emp.id] : monitored.filter(i=>i!==emp.id))}
              trackColor={{false:"#E5E7EB",true:"#BFDBFE"}} thumbColor={monitored.includes(emp.id)?"#2490EF":"#9CA3AF"}/>
          </View>
        ))}
      </View>

      <TouchableOpacity style={styles.saveBtn} onPress={save}>
        <Text style={styles.saveBtnText}>{t("save")}</Text>
      </TouchableOpacity>
      <Text style={styles.copy}>© Copyright NEXUS RAJAN 2026 DJIBOUTI</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex:1, backgroundColor:"#F8FAFC" },
  card: { margin:12, marginBottom:8, backgroundColor:"#fff", borderRadius:12, overflow:"hidden",
    shadowColor:"#000",shadowOpacity:0.04,shadowRadius:6,elevation:2 },
  sectionTitle: { padding:14, fontSize:14, fontWeight:"700", color:"#111827",
    borderBottomWidth:0.5, borderBottomColor:"#F3F4F6" },
  row: { flexDirection:"row", alignItems:"center", justifyContent:"space-between",
    paddingHorizontal:16, paddingVertical:14, borderBottomWidth:0.5, borderBottomColor:"#F9FAFB" },
  rowLabel: { fontSize:14, color:"#374151", flex:1 },
  saveBtn: { margin:12, marginTop:16, height:50, backgroundColor:"#0D1F3C", borderRadius:14,
    alignItems:"center", justifyContent:"center" },
  saveBtnText: { color:"#fff", fontWeight:"700", fontSize:16 },
  copy: { textAlign:"center", color:"#D1D5DB", fontSize:10, marginBottom:24 },
});
