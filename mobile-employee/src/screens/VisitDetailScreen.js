// NEXUS RAJAN TRACKER EMPLOYEE — Visit detail: comments + photos + materials + end visit
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import React, { useState, useEffect } from "react";
import { View, Text, ScrollView, TouchableOpacity, TextInput, Image,
         StyleSheet, Alert, ActivityIndicator } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useRoute } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { getVisitFull, addComment, addPhoto, addMaterials, endVisit } from "../services/api";

export default function VisitDetailScreen() {
  const { t } = useTranslation();
  const { params } = useRoute();
  const { visitId, clientName } = params;
  const [visit, setVisit] = useState(null);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [materialName, setMaterialName] = useState("");
  const [materialQty, setMaterialQty] = useState("");

  const load = () => getVisitFull(visitId).then(r => setVisit(r.data)).catch(()=>{});
  useEffect(() => { load(); }, []);

  const submitComment = async () => {
    if (!comment.trim()) return;
    setSending(true);
    try { await addComment(visitId, comment); setComment(""); load(); } catch {}
    finally { setSending(false); }
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") { Alert.alert("Camera permission needed"); return; }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.7, exif: false });
    if (!result.canceled) {
      try {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(()=>null);
        await addPhoto(visitId, result.assets[0].uri, loc?.coords?.latitude, loc?.coords?.longitude, "");
        load();
      } catch (e) { Alert.alert("Error", "Could not upload photo"); }
    }
  };

  const submitMaterial = async () => {
    if (!materialName.trim()) return;
    try {
      await addMaterials(visitId, [{ item_name: materialName, quantity: parseFloat(materialQty)||null, unit: "" }]);
      setMaterialName(""); setMaterialQty(""); load();
    } catch {}
  };

  const handleEndVisit = async () => {
    Alert.alert("End visit", "Mark this visit as complete?", [
      { text:"Cancel", style:"cancel" },
      { text:"End visit", style:"destructive", onPress: async () => {
        try {
          const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
          await endVisit(visitId, { latitude: loc.coords.latitude, longitude: loc.coords.longitude });
          load();
        } catch (e) { Alert.alert("Error", e.message); }
      }}
    ]);
  };

  if (!visit) return <ActivityIndicator style={{ flex:1 }} color="#2490EF"/>;

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.clientName}>{clientName}</Text>
        {visit.visit?.is_active && (
          <TouchableOpacity style={styles.endBtn} onPress={handleEndVisit}>
            <Text style={styles.endBtnText}>End visit</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Comments */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Comments ({visit.comments?.length||0})</Text>
        {visit.comments?.map(c => (
          <View key={c.id} style={styles.commentRow}>
            <Text style={styles.commentMeta}>{c.author} · {c.posted_at?.slice(0,16)}</Text>
            <Text style={styles.commentText}>{c.content}</Text>
          </View>
        ))}
        <View style={styles.inputRow}>
          <TextInput value={comment} onChangeText={setComment} placeholder="Add a comment..."
            placeholderTextColor="#9CA3AF" style={styles.textInput} multiline/>
          <TouchableOpacity style={styles.sendBtn} onPress={submitComment} disabled={sending}>
            {sending?<ActivityIndicator color="#fff" size="small"/>:<Text style={styles.sendBtnText}>Send</Text>}
          </TouchableOpacity>
        </View>
      </View>

      {/* Photos */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Photos ({visit.photos?.length||0})</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {visit.photos?.map(p => (
            <View key={p.id} style={styles.photoBox}>
              <Image source={{uri:p.file_url}} style={styles.photo} resizeMode="cover"/>
              <Text style={styles.photoMeta}>{p.captured_at?.slice(11,16)}</Text>
            </View>
          ))}
          <TouchableOpacity style={styles.addPhotoBtn} onPress={takePhoto}>
            <Text style={styles.addPhotoBtnText}>📷{`\n`}Photo</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Materials */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Materials ({visit.materials?.length||0})</Text>
        {visit.materials?.map(m => (
          <View key={m.id} style={styles.materialRow}>
            <Text style={styles.materialName}>{m.item_name}</Text>
            <Text style={styles.materialQty}>{m.quantity} {m.unit||""}</Text>
          </View>
        ))}
        <View style={styles.inputRow}>
          <TextInput value={materialName} onChangeText={setMaterialName} placeholder="Item name"
            placeholderTextColor="#9CA3AF" style={[styles.textInput,{flex:2}]}/>
          <TextInput value={materialQty} onChangeText={setMaterialQty} placeholder="Qty"
            placeholderTextColor="#9CA3AF" keyboardType="numeric" style={[styles.textInput,{flex:1}]}/>
          <TouchableOpacity style={styles.sendBtn} onPress={submitMaterial}>
            <Text style={styles.sendBtnText}>Add</Text>
          </TouchableOpacity>
        </View>
      </View>
      <Text style={styles.copy}>© Copyright NEXUS RAJAN 2026 DJIBOUTI</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:{flex:1,backgroundColor:"#F8FAFC"},
  header:{padding:16,backgroundColor:"#0D1F3C",flexDirection:"row",alignItems:"center",justifyContent:"space-between"},
  clientName:{color:"#C9963D",fontSize:17,fontWeight:"700",flex:1},
  endBtn:{backgroundColor:"#DC2626",paddingHorizontal:14,paddingVertical:8,borderRadius:10},
  endBtnText:{color:"#fff",fontWeight:"700",fontSize:13},
  section:{backgroundColor:"#fff",margin:12,borderRadius:12,overflow:"hidden",
    shadowColor:"#000",shadowOpacity:0.04,shadowRadius:6,elevation:2},
  sectionTitle:{padding:14,fontSize:14,fontWeight:"700",color:"#111827",
    borderBottomWidth:0.5,borderBottomColor:"#F3F4F6"},
  commentRow:{padding:12,borderBottomWidth:0.5,borderBottomColor:"#F9FAFB"},
  commentMeta:{fontSize:11,color:"#9CA3AF",marginBottom:4},
  commentText:{fontSize:14,color:"#374151",lineHeight:20},
  inputRow:{flexDirection:"row",alignItems:"flex-end",padding:12,gap:8},
  textInput:{flex:1,backgroundColor:"#F9FAFB",borderRadius:10,paddingHorizontal:12,
    paddingVertical:8,fontSize:14,color:"#111827",borderWidth:0.5,borderColor:"#E5E7EB",minHeight:40},
  sendBtn:{height:40,paddingHorizontal:14,backgroundColor:"#0D1F3C",borderRadius:10,
    alignItems:"center",justifyContent:"center"},
  sendBtnText:{color:"#C9963D",fontWeight:"700",fontSize:13},
  photoBox:{marginLeft:12,marginVertical:8,alignItems:"center"},
  photo:{width:100,height:100,borderRadius:10},
  photoMeta:{fontSize:10,color:"#9CA3AF",marginTop:4},
  addPhotoBtn:{width:100,height:100,borderRadius:10,borderWidth:1.5,borderColor:"#E5E7EB",
    borderStyle:"dashed",alignItems:"center",justifyContent:"center",
    margin:12,backgroundColor:"#F9FAFB"},
  addPhotoBtnText:{textAlign:"center",color:"#6B7280",fontSize:12},
  materialRow:{flexDirection:"row",justifyContent:"space-between",
    padding:12,borderBottomWidth:0.5,borderBottomColor:"#F9FAFB"},
  materialName:{fontSize:13,color:"#374151",flex:1},
  materialQty:{fontSize:13,color:"#6B7280",fontWeight:"600"},
  copy:{textAlign:"center",color:"#D1D5DB",fontSize:10,marginVertical:16},
});
