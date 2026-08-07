// NEXUS RAJAN TRACKER HR — Employee journey / route map
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import React, { useState, useEffect } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import MapView, { Polyline, Marker, PROVIDER_DEFAULT } from "react-native-maps";
import { useTranslation } from "react-i18next";
import { listEmployees, getEmployeeJourney } from "../services/api";
import { format, subDays } from "date-fns";

export default function JourneyScreen({ route }) {
  const { t } = useTranslation();
  const preselected = route?.params?.empId;
  const preselectedName = route?.params?.empName;
  const [employees, setEmployees] = useState([]);
  const [selectedEmp, setSelectedEmp] = useState(preselected || null);
  const [dateFrom, setDateFrom] = useState(format(new Date(),"yyyy-MM-dd"));
  const [dateTo, setDateTo] = useState(format(new Date(),"yyyy-MM-dd"));
  const [journey, setJourney] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    listEmployees({ role:"field_employee" }).then(r => setEmployees(r.data)).catch(()=>{});
  }, []);

  const loadJourney = async () => {
    if (!selectedEmp) return;
    setLoading(true);
    try {
      const r = await getEmployeeJourney(selectedEmp, dateFrom, dateTo);
      setJourney(r.data);
    } catch {} finally { setLoading(false); }
  };

  const pings = journey?.pings || [];
  const coords = pings.map(p => ({ latitude: parseFloat(p.latitude), longitude: parseFloat(p.longitude) }));

  const region = coords.length ? {
    latitude: coords[Math.floor(coords.length/2)].latitude,
    longitude: coords[Math.floor(coords.length/2)].longitude,
    latitudeDelta: 0.05, longitudeDelta: 0.05
  } : { latitude: 11.5886, longitude: 43.1451, latitudeDelta: 0.5, longitudeDelta: 0.5 };

  return (
    <ScrollView style={styles.container}>
      {/* Filters */}
      <View style={styles.filterCard}>
        <View style={styles.pickerRow}>
          <Text style={styles.filterLabel}>{t("select_employee")}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {employees.map(e => (
              <TouchableOpacity key={e.id} onPress={() => setSelectedEmp(e.id)}
                style={[styles.empChip, selectedEmp===e.id && styles.empChipActive]}>
                <Text style={[styles.empChipText, selectedEmp===e.id && styles.empChipTextActive]}>
                  {e.full_name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
        <TouchableOpacity style={[styles.showBtn, !selectedEmp && styles.btnDisabled]}
          onPress={loadJourney} disabled={!selectedEmp || loading}>
          {loading ? <ActivityIndicator color="#fff"/> : <Text style={styles.showBtnText}>{t("show_journey")}</Text>}
        </TouchableOpacity>
      </View>

      {/* Stats */}
      {journey && (
        <View style={styles.statsRow}>
          <View style={styles.statPill}>
            <Text style={styles.statVal}>{journey.total_km} km</Text>
            <Text style={styles.statLbl}>{t("total_km")}</Text>
          </View>
          <View style={styles.statPill}>
            <Text style={styles.statVal}>{pings.length}</Text>
            <Text style={styles.statLbl}>GPS pings</Text>
          </View>
          <View style={styles.statPill}>
            <Text style={styles.statVal}>{journey.visits?.length || 0}</Text>
            <Text style={styles.statLbl}>{t("visits_today")}</Text>
          </View>
        </View>
      )}

      {/* Map */}
      <MapView style={styles.map} region={region} provider={PROVIDER_DEFAULT}>
        {coords.length > 1 && <Polyline coordinates={coords} strokeColor="#2490EF" strokeWidth={3}/>}
        {coords.length > 0 && (
          <Marker coordinate={coords[0]} title="Start" pinColor="green"/>
        )}
        {coords.length > 1 && (
          <Marker coordinate={coords[coords.length-1]} title="Latest" pinColor="red"/>
        )}
        {(journey?.visits || []).map((v,i) => (
          <Marker key={i} coordinate={{ latitude:parseFloat(v.latitude), longitude:parseFloat(v.longitude) }}
            title={v.place} description={v.checked_in_at}/>
        ))}
      </MapView>

      {/* Chronological place list */}
      {(journey?.visits || []).map((v,i) => (
        <View key={i} style={styles.visitRow}>
          <Text style={styles.visitNum}>{i+1}</Text>
          <View style={styles.visitInfo}>
            <Text style={styles.visitPlace}>{v.place}</Text>
            <Text style={styles.visitTime}>
              {v.checked_in_at?.slice(11,16)} → {v.checked_out_at?.slice(11,16) || "—"}
            </Text>
          </View>
          {v.rating && <Text style={styles.visitRating}>{"⭐".repeat(v.rating)}</Text>}
        </View>
      ))}

      <Text style={styles.copy}>© Copyright NEXUS RAJAN 2026 DJIBOUTI</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex:1, backgroundColor:"#F8FAFC" },
  filterCard: { margin:12, backgroundColor:"#fff", borderRadius:12, padding:14,
    shadowColor:"#000",shadowOpacity:0.04,shadowRadius:6,elevation:2 },
  pickerRow: { marginBottom:12 },
  filterLabel: { fontSize:12, fontWeight:"600", color:"#6B7280", marginBottom:8, textTransform:"uppercase" },
  empChip: { paddingHorizontal:14, paddingVertical:8, borderRadius:20, borderWidth:1,
    borderColor:"#E5E7EB", marginRight:8, backgroundColor:"#F9FAFB" },
  empChipActive: { backgroundColor:"#EFF6FF", borderColor:"#2490EF" },
  empChipText: { fontSize:13, color:"#6B7280" },
  empChipTextActive: { color:"#2490EF", fontWeight:"600" },
  showBtn: { height:44, backgroundColor:"#0D1F3C", borderRadius:12, alignItems:"center", justifyContent:"center" },
  btnDisabled: { opacity:0.4 },
  showBtnText: { color:"#fff", fontWeight:"700", fontSize:15 },
  statsRow: { flexDirection:"row", marginHorizontal:12, marginBottom:8, gap:8 },
  statPill: { flex:1, backgroundColor:"#fff", borderRadius:10, padding:12, alignItems:"center",
    shadowColor:"#000",shadowOpacity:0.04,shadowRadius:4,elevation:2 },
  statVal: { fontSize:20, fontWeight:"700", color:"#0D1F3C" },
  statLbl: { fontSize:11, color:"#6B7280", marginTop:2 },
  map: { height:320, marginHorizontal:12, marginBottom:12, borderRadius:12 },
  visitRow: { flexDirection:"row", alignItems:"center", marginHorizontal:12, marginBottom:8,
    backgroundColor:"#fff", borderRadius:10, padding:12, gap:10,
    shadowColor:"#000",shadowOpacity:0.03,shadowRadius:4,elevation:1 },
  visitNum: { width:28, height:28, borderRadius:14, backgroundColor:"#EFF6FF",
    textAlign:"center", lineHeight:28, color:"#2490EF", fontWeight:"700", fontSize:13 },
  visitInfo: { flex:1 },
  visitPlace: { fontSize:14, fontWeight:"600", color:"#111827" },
  visitTime: { fontSize:12, color:"#6B7280", marginTop:2 },
  visitRating: { fontSize:14 },
  copy: { textAlign:"center", color:"#D1D5DB", fontSize:10, marginVertical:16 },
});
