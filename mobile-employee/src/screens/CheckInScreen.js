// NEXUS RAJAN TRACKER EMPLOYEE — Check-in / Check-out screen
// GPS tracking runs independently — these are admin events only
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import React, { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet, Alert } from "react-native";
import * as Location from "expo-location";
import { useTranslation } from "react-i18next";
import { checkIn, checkOut, getTodayShift } from "../services/api";

export default function CheckInScreen() {
  const { t } = useTranslation();
  const [shift, setShift] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    getTodayShift().then(r => setShift(r.data)).catch(()=>{});
  }, []);

  const getLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") throw new Error("Location permission denied");
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    return loc.coords;
  };

  const handleCheckIn = async () => {
    setLoading(true);
    try {
      const coords = await getLocation();
      await checkIn({ latitude: coords.latitude, longitude: coords.longitude });
      const r = await getTodayShift(); setShift(r.data);
      Alert.alert("Checked in", "Your shift has started. GPS tracking continues independently.");
    } catch (e) { Alert.alert("Error", e.message); }
    finally { setLoading(false); }
  };

  const handleCheckOut = async () => {
    setLoading(true);
    try {
      const coords = await getLocation();
      const r = await checkOut({ latitude: coords.latitude, longitude: coords.longitude });
      const updated = await getTodayShift(); setShift(updated.data);
      Alert.alert("Checked out",
        `Shift ended.\n\nDistance: ${r.data.total_km} km\nDuration: ${Math.round(r.data.total_minutes/60*10)/10} hrs\n\nNote: GPS tracking continues until your duty end time.`);
    } catch (e) { Alert.alert("Error", e.message); }
    finally { setLoading(false); }
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Shift status</Text>
        {shift ? (<>
          <View style={styles.row}><Text style={styles.lbl}>Check-in</Text>
            <Text style={styles.val}>{shift.checked_in_at?.slice(11,16)||"—"}</Text></View>
          <View style={styles.row}><Text style={styles.lbl}>Check-out</Text>
            <Text style={styles.val}>{shift.checked_out_at?.slice(11,16)||"—"}</Text></View>
          <View style={styles.row}><Text style={styles.lbl}>Distance</Text>
            <Text style={styles.val}>{shift.total_km||0} km</Text></View>
        </>) : <Text style={styles.noShift}>No shift today</Text>}
      </View>

      <View style={styles.note}>
        <Text style={styles.noteTitle}>📡 GPS tracking</Text>
        <Text style={styles.noteText}>Your GPS is recording throughout your duty window, regardless of check-in status. Check-in and check-out are administrative records only.</Text>
      </View>

      {!shift?.is_active ? (
        <TouchableOpacity style={[styles.mainBtn, styles.checkInBtn, loading&&{opacity:0.6}]}
          onPress={handleCheckIn} disabled={loading || !!shift?.checked_in_at}>
          {loading?<ActivityIndicator color="#fff"/>:<>
            <Text style={styles.btnIcon}>▶</Text>
            <Text style={styles.btnText}>{t("check_in")}</Text>
          </>}
        </TouchableOpacity>
      ) : (
        <TouchableOpacity style={[styles.mainBtn, styles.checkOutBtn, loading&&{opacity:0.6}]}
          onPress={handleCheckOut} disabled={loading}>
          {loading?<ActivityIndicator color="#fff"/>:<>
            <Text style={styles.btnIcon}>⏹</Text>
            <Text style={styles.btnText}>{t("check_out")}</Text>
          </>}
        </TouchableOpacity>
      )}
      <Text style={styles.copy}>© Copyright NEXUS RAJAN 2026 DJIBOUTI</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container:{flex:1,backgroundColor:"#F8FAFC",padding:16},
  card:{backgroundColor:"#fff",borderRadius:14,padding:16,marginBottom:12,
    shadowColor:"#000",shadowOpacity:0.04,shadowRadius:6,elevation:2},
  sectionTitle:{fontSize:14,fontWeight:"700",color:"#111827",marginBottom:12},
  row:{flexDirection:"row",justifyContent:"space-between",paddingVertical:10,
    borderBottomWidth:0.5,borderBottomColor:"#F3F4F6"},
  lbl:{fontSize:13,color:"#6B7280"},val:{fontSize:13,fontWeight:"600",color:"#111827"},
  noShift:{textAlign:"center",color:"#9CA3AF",paddingVertical:8},
  note:{backgroundColor:"#EFF6FF",borderRadius:12,padding:14,marginBottom:20,
    borderWidth:1,borderColor:"#BFDBFE"},
  noteTitle:{fontSize:13,fontWeight:"700",color:"#1E40AF",marginBottom:6},
  noteText:{fontSize:12,color:"#1E3A8A",lineHeight:18},
  mainBtn:{height:64,borderRadius:18,flexDirection:"row",alignItems:"center",
    justifyContent:"center",gap:12},
  checkInBtn:{backgroundColor:"#16A34A"},
  checkOutBtn:{backgroundColor:"#DC2626"},
  btnIcon:{color:"#fff",fontSize:20},
  btnText:{color:"#fff",fontSize:18,fontWeight:"800"},
  copy:{textAlign:"center",color:"#D1D5DB",fontSize:10,marginTop:"auto",paddingVertical:16},
});
