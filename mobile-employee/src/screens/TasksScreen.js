// My tasks (guide: filter chips, recurring ↻, priority, due, checklist progress, comment count)
import React, { useCallback, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, StyleSheet } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { Badge, Empty } from "../core/ui";
import { C } from "../core/theme";
import { listTasks } from "../core/api";
import { fmtDay, todayISO } from "../core/format";

const FILTERS = [["all", "All"], ["open", "Open"], ["in_progress", "In progress"], ["completed", "Done"]];
const PRIO = { high: ["red", "High"], medium: ["amber", "Medium"], low: ["green", "Low"] };
const RECUR = { daily: "Daily", weekly: "Weekly", monthly: "Monthly" };

export default function TasksScreen() {
  const { t } = useTranslation();
  const nav = useNavigation();
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState("all");
  const [refreshing, setRefreshing] = useState(false);

  const load = () => listTasks().then(r => setTasks(r.data.filter(x => x.status !== "cancelled"))).catch(() => {});
  useFocusEffect(useCallback(() => { load(); }, []));

  const shown = tasks.filter(x => filter === "all" || x.status === filter);
  const openCount = tasks.filter(x => x.status === "open" || x.status === "in_progress").length;
  const due = (x) => {
    if (x.status === "completed") return <Badge tone="green">{t("Done")}</Badge>;
    if (!x.due_date) return null;
    const today = todayISO();
    if (x.due_date === today) return <Badge tone="amber">{t("Due today")}</Badge>;
    if (x.due_date < today) return <Badge tone="red">{t("Overdue")} · {fmtDay(x.due_date)}</Badge>;
    return <Badge tone="gray">{t("Due")} {fmtDay(x.due_date)}</Badge>;
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={st.filters}>
        {FILTERS.map(([k, l]) => (
          <TouchableOpacity key={k} onPress={() => setFilter(k)} style={[st.chip, filter === k && st.chipOn]}>
            <Text style={[st.chipText, filter === k && { color: "#fff" }]}>{t(l)}</Text>
          </TouchableOpacity>
        ))}
        <View style={{ flex: 1 }} />
        {openCount > 0 && <Badge tone="red">{t("{{n}} open", { n: openCount })}</Badge>}
      </View>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} colors={[C.brand]} />}
        contentContainerStyle={{ paddingBottom: 20 }}>
        {shown.map(x => {
          const [tone, label] = PRIO[x.priority] || PRIO.medium;
          return (
            <TouchableOpacity key={x.id} onPress={() => nav.navigate("TaskDetail", { id: x.id })}
              style={[st.card, { borderLeftColor: x.requested_by_customer ? C.brand : x.status === "completed" ? C.green : tone === "red" ? C.red : C.line }, x.status === "completed" && { opacity: 0.7 }]}>
              {x.requested_by_customer ? <Text style={st.customer}>{t("Requested by customer")}</Text> : null}
              <View style={st.titleRow}>
                <Text style={st.title} numberOfLines={2}>{x.title}</Text>
                {x.is_recurring ? <Text style={{ color: C.brand, fontSize: 16 }}>↻</Text> : null}
              </View>
              <Text style={st.client}>{x.client_name || t("Internal")}</Text>
              <View style={st.badges}>
                {x.is_recurring && x.recur_pattern ? <Badge tone="blue">↻ {t(RECUR[x.recur_pattern] || x.recur_pattern)}</Badge> : null}
                <Badge tone={tone}>{t(label)}</Badge>
                {due(x)}
              </View>
              {x.checklist_total > 0 && (
                <View style={{ marginTop: 8 }}>
                  <Text style={st.meta}>{t("Checklist")} {x.checklist_done}/{x.checklist_total}</Text>
                  <View style={st.bar}><View style={[st.fill, { width: `${(x.checklist_done / x.checklist_total) * 100}%` }]} /></View>
                </View>
              )}
              <View style={st.foot}>
                <Text style={st.meta}>TASK-{new Date(x.created_at).getFullYear()}-{String(x.id).padStart(4, "0")}</Text>
                {x.comment_count > 0 ? <Text style={[st.meta, { color: C.brand }]}>💬 {t("{{n}} comments", { n: x.comment_count })}</Text> : null}
              </View>
            </TouchableOpacity>
          );
        })}
        {!shown.length && <Empty>{t("No tasks")}</Empty>}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  filters: { flexDirection: "row", alignItems: "center", gap: 6, padding: 10, backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: C.line },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, backgroundColor: "#EEF1F3" },
  chipOn: { backgroundColor: C.brand },
  chipText: { fontSize: 12, fontWeight: "700", color: C.muted },
  card: { backgroundColor: "#fff", marginHorizontal: 12, marginTop: 10, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: C.line, borderLeftWidth: 4 },
  customer: { fontSize: 11, fontWeight: "700", color: C.brand, marginBottom: 2 },
  titleRow: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  title: { fontSize: 15, fontWeight: "700", color: C.ink, flex: 1 },
  client: { fontSize: 12, color: C.brand, marginTop: 2 },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  meta: { fontSize: 11, color: C.muted },
  bar: { height: 4, backgroundColor: "#E5E9EC", borderRadius: 2, marginTop: 3 },
  fill: { height: 4, backgroundColor: C.brand, borderRadius: 2 },
  foot: { flexDirection: "row", justifyContent: "space-between", marginTop: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: "#F0F2F4" },
});
