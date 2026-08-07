// NEXUS RAJAN TRACKER EMPLOYEE — Today's visits list
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import React, { useState, useCallback } from "react";
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, StyleSheet, Alert, Modal } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import * as Location from "expo-location";
import { useTranslation } from "react-i18next";
import { getTodayVisits, listClients, startVisit } from "../services/api";

export default function VisitsScreen() {
  const { t } = useTranslation();
  const nav = useNavigation();
  const [visits, setVisits] = useState([]);
  const [clients, setClients] = useState([]);
  const [showStart, setShowStart] = useState(false);
  const [selectedClient, setSelectedClient] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const [v, c] = await Promise.all([getTodayVisits(), listClients()]);
      setVisits(v.data); setClients(c.data);
    } catch {}
  };

  useFocusEffect(useCallback(() => { load(); }, []));
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const handleStartVisit = async () => {
    if (!selectedClient) { Alert.alert("Select a client"); return; }
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") throw new Error("Location needed");
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      await startVisit({ client_id: selectedClient, latitude: loc.coords.latitude, longitude: loc.coords.longitude });
      setShowStart(false); setSelectedClient(null); load();
    } catch (e) { Alert.alert("Error", e.message); }
  };

  return (
    <View style={{ flex:1, backgroundColor:"#F8FAFC" }}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2490EF"/>}>
        <TouchableOpacity style={styles.startBtn} onPress={() => setShowStart(true)}>
          <Text style={styles.startBtnText}>+ {t("start_visit")}</Text>
        </TouchableOpacity>

        {visits.map(v => (
          <TouchableOpacity key={v.id} style={styles.visitCard}
            onPress={() => nav.navigate("VisitDetail", { visitId: v.id, clientName: v.client })}>
            <View style={styles.visitHeader}>
              <Text style={styles.visitClient}>{v.client}</Text>
              {v.is_active && <View style={styles.activeDot}><Text style={styles.activeDotText}>● Active</Text></View>}
            </View>
            <Text style={styles.visitTime}>
              {v.checked_in_at?.slice(11,16)} {v.checked_out_at ? `→ ${v.checked_out_at?.slice(11,16)}` : "→ ongoing"}
            </Text>
            {v.rating && <Text>{"⭐".repeat(v.rating)}</Text>}
          </TouchableOpacity>
        ))}
        {visits.length===0&&<Text style={styles.empty}>No visits today</Text>}
        <Text style={styles.copy}>© Copyright NEXUS RAJAN 2026 DJIBOUTI</Text>
      </ScrollView>

      <Modal visible={showStart} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modal}>
          <Text style={styles.modalTitle}>Select client</Text>
          <ScrollView>
            {clients.map(c => (
              <TouchableOpacity key={c.id} onPress={() => setSelectedClient(c.id)}
                style={[styles.clientRow, selectedClient===c.id && styles.clientRowActive]}>
                <Text style={[styles.clientName, selectedClient===c.id && {color:"#2490EF"}]}>{c.name}</Text>
                <Text style={styles.clientAddr}>{c.address||""}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <View style={styles.modalBtns}>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowStart(false)}>
              <Text style={{color:"#374151",fontWeight:"600"}}>{t("cancel")}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.confirmBtn} onPress={handleStartVisit}>
              <Text style={{color:"#fff",fontWeight:"700"}}>Start visit</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  startBtn:{margin:12,height:48,backgroundColor:"#0D1F3C",borderRadius:14,
    alignItems:"center",justifyContent:"center"},
  startBtnText:{color:"#C9963D",fontWeight:"700",fontSize:15},
  visitCard:{backgroundColor:"#fff",margin:12,marginTop:0,borderRadius:12,padding:14,
    shadowColor:"#000",shadowOpacity:0.04,shadowRadius:6,elevation:2},
  visitHeader:{flexDirection:"row",justifyContent:"space-between",marginBottom:6},
  visitClient:{fontSize:15,fontWeight:"700",color:"#111827"},
  activeDot:{backgroundColor:"#DCFCE7",paddingHorizontal:8,paddingVertical:3,borderRadius:8},
  activeDotText:{color:"#16A34A",fontSize:11,fontWeight:"700"},
  visitTime:{fontSize:13,color:"#6B7280"},
  empty:{textAlign:"center",color:"#9CA3AF",padding:32},
  copy:{textAlign:"center",color:"#D1D5DB",fontSize:10,marginVertical:16},
  modal:{flex:1,padding:16,backgroundColor:"#F8FAFC"},
  modalTitle:{fontSize:18,fontWeight:"700",color:"#111827",marginBottom:16},
  clientRow:{backgroundColor:"#fff",borderRadius:12,padding:14,marginBottom:6,
    borderWidth:1,borderColor:"#E5E7EB"},
  clientRowActive:{borderColor:"#2490EF",backgroundColor:"#EFF6FF"},
  clientName:{fontSize:14,fontWeight:"600",color:"#111827"},
  clientAddr:{fontSize:12,color:"#6B7280",marginTop:2},
  modalBtns:{flexDirection:"row",gap:10,marginTop:16},
  cancelBtn:{flex:1,height:48,borderRadius:12,borderWidth:1,borderColor:"#E5E7EB",
    alignItems:"center",justifyContent:"center",backgroundColor:"#fff"},
  confirmBtn:{flex:1,height:48,borderRadius:12,backgroundColor:"#0D1F3C",
    alignItems:"center",justifyContent:"center"},
});
