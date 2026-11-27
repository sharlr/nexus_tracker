// Team list: live status of every field employee, search + status filter
import React, { useCallback, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, StyleSheet, TextInput } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { Avatar, Badge, Empty } from "../core/ui";
import { C } from "../core/theme";
import { getTeamStatus } from "../core/api";
import { fmtTime } from "../core/format";
import { STATUS, statusOf } from "../core/teamStatus";

const FILTERS = ["all", "active", "not_checked_in", "gps_off", "checked_out"];

export default function TeamScreen() {
  const { t } = useTranslation();
  const nav = useNavigation();
  const [team, setTeam] = useState([]);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [refreshing, setRefreshing] = useState(false);

  const load = () => getTeamStatus().then(r => setTeam(r.data)).catch(() => {});
  useFocusEffect(useCallback(() => { load(); const i = setInterval(load, 30000); return () => clearInterval(i); }, []));

  const shown = team.filter(e => {
    const s = statusOf(e);
    return (filter === "all" || s === filter || (filter === "active" && s === "low_battery"))
      && (!q || `${e.full_name} ${e.department || ""} ${e.branch || ""}`.toLowerCase().includes(q.toLowerCase()));
  });

  return (
    <View style={{ flex: 1 }}>
      <View style={st.bar}>
        <TextInput value={q} onChangeText={setQ} placeholder={t("Search…")} placeholderTextColor="#9AA4AD" style={st.search} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingTop: 8 }}>
          {FILTERS.map(f => (
            <TouchableOpacity key={f} onPress={() => setFilter(f)} style={[st.chip, filter === f && st.chipOn]}>
              <Text style={[st.chipText, filter === f && { color: "#fff" }]}>{f === "all" ? t("All") : t(STATUS[f][0])}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} colors={[C.brand]} />}>
        {shown.map(e => {
          const s = statusOf(e);
          const [label, tone, color] = STATUS[s];
          return (
            <TouchableOpacity key={e.id} style={st.row} onPress={() => nav.navigate("Employee", { id: e.id })}>
              <View>
                <Avatar id={e.id} name={e.full_name} size={42} />
                <View style={[st.dot, { backgroundColor: color }]} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={st.name}>{e.full_name}</Text>
                <Text style={st.sub}>
                  {e.department || "—"}{e.checked_in_at ? ` · ${t("in")} ${fmtTime(e.checked_in_at)}` : ""}{e.visits_today ? ` · ${t("{{n}} visit(s)", { n: e.visits_today })}` : ""}
                </Text>
              </View>
              <View style={{ alignItems: "flex-end", gap: 4 }}>
                <Badge tone={tone}>{t(label)}</Badge>
                {e.battery_level != null && <Text style={[st.sub, e.battery_level <= 20 && { color: C.red, fontWeight: "700" }]}>🔋 {e.battery_level}%</Text>}
              </View>
            </TouchableOpacity>
          );
        })}
        {!shown.length && <Empty>{t("No employees match.")}</Empty>}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  bar: { backgroundColor: "#fff", padding: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  search: { height: 42, borderWidth: 1, borderColor: C.line, borderRadius: 8, paddingHorizontal: 12, fontSize: 15, color: C.ink },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, backgroundColor: "#EEF1F3" },
  chipOn: { backgroundColor: C.brand },
  chipText: { fontSize: 12, fontWeight: "700", color: C.muted },
  row: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#fff", paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#F0F2F4" },
  dot: { position: "absolute", right: -1, bottom: -1, width: 13, height: 13, borderRadius: 7, borderWidth: 2, borderColor: "#fff" },
  name: { fontSize: 15, fontWeight: "700", color: C.ink },
  sub: { fontSize: 12, color: C.muted, marginTop: 2 },
});
