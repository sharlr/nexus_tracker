// NEXUS RAJAN TRACKER EMPLOYEE — Tasks (Kanban: open, in progress, done)
// © Copyright NEXUS RAJAN 2026 DJIBOUTI
import React, { useState, useCallback } from "react";
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, StyleSheet, Alert } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { listTasks, completeTask } from "../services/api";

const PRIORITY_COLORS = { high:"#EF4444", medium:"#F59E0B", low:"#22C55E" };

export default function TasksScreen() {
  const { t } = useTranslation();
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState("open");
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try { const r = await listTasks(); setTasks(r.data); } catch {}
  };

  useFocusEffect(useCallback(() => { load(); },[]) );
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const handleComplete = (id) => {
    Alert.alert("Complete task", "Mark this task as done?", [
      { text:"Cancel", style:"cancel" },
      { text:"Complete", onPress: async () => {
        try { await completeTask(id); load(); } catch {}
      }}
    ]);
  };

  const filtered = tasks.filter(t => t.status === filter);

  return (
    <View style={{ flex:1, backgroundColor:"#F8FAFC" }}>
      <View style={styles.filterRow}>
        {["open","in_progress","completed"].map(s => (
          <TouchableOpacity key={s} onPress={() => setFilter(s)}
            style={[styles.filterBtn, filter===s && styles.filterBtnActive]}>
            <Text style={[styles.filterText, filter===s && styles.filterTextActive]}>
              {s.replace("_"," ")}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2490EF"/>}>
        {filtered.map(task => (
          <View key={task.id} style={styles.taskCard}>
            <View style={styles.taskHeader}>
              <View style={[styles.priorityDot,{backgroundColor:PRIORITY_COLORS[task.priority]||"#9CA3AF"}]}/>
              <Text style={styles.taskTitle} numberOfLines={2}>{task.title}</Text>
            </View>
            {task.client_name && <Text style={styles.taskClient}>📍 {task.client_name}</Text>}
            {task.due_date && <Text style={styles.taskDue}>Due: {task.due_date}</Text>}
            {task.status !== "completed" && (
              <TouchableOpacity style={styles.completeBtn} onPress={() => handleComplete(task.id)}>
                <Text style={styles.completeBtnText}>✓ Mark complete</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
        {filtered.length===0 && <Text style={styles.empty}>No {filter.replace("_"," ")} tasks</Text>}
        <Text style={styles.copy}>© Copyright NEXUS RAJAN 2026 DJIBOUTI</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  filterRow:{flexDirection:"row",padding:12,gap:8},
  filterBtn:{flex:1,paddingVertical:8,borderRadius:10,borderWidth:1,
    borderColor:"#E5E7EB",alignItems:"center",backgroundColor:"#fff"},
  filterBtnActive:{backgroundColor:"#0D1F3C",borderColor:"#0D1F3C"},
  filterText:{fontSize:12,color:"#6B7280",fontWeight:"500",textTransform:"capitalize"},
  filterTextActive:{color:"#fff"},
  taskCard:{backgroundColor:"#fff",margin:12,marginTop:0,borderRadius:12,padding:14,
    shadowColor:"#000",shadowOpacity:0.04,shadowRadius:6,elevation:2},
  taskHeader:{flexDirection:"row",gap:10,marginBottom:8},
  priorityDot:{width:10,height:10,borderRadius:5,marginTop:4,flexShrink:0},
  taskTitle:{fontSize:14,fontWeight:"600",color:"#111827",flex:1,lineHeight:20},
  taskClient:{fontSize:12,color:"#6B7280",marginBottom:4},
  taskDue:{fontSize:12,color:"#9CA3AF",marginBottom:8},
  completeBtn:{height:36,backgroundColor:"#DCFCE7",borderRadius:8,
    alignItems:"center",justifyContent:"center"},
  completeBtnText:{color:"#16A34A",fontWeight:"700",fontSize:13},
  empty:{textAlign:"center",color:"#9CA3AF",padding:32},
  copy:{textAlign:"center",color:"#D1D5DB",fontSize:10,marginVertical:16},
});
