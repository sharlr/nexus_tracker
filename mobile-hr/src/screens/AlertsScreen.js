// Alerts: type filter, unread first, mark one / all as read
import React, { useCallback, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, StyleSheet, Alert } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { Badge, Button, Empty } from "../core/ui";
import { C } from "../core/theme";
import { getAlerts, markAlertRead, markAllRead } from "../core/api";
import { alertMessage, ALERT_TYPES } from "../core/alertText";
import { errText, fmtDayTime } from "../core/format";

const BAR = { red: C.red, amber: C.amber, blue: C.brand, purple: C.purple, gray: C.line };

export default function AlertsScreen() {
  const { t } = useTranslation();
  const [alerts, setAlerts] = useState([]);
  const [type, setType] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = () => getAlerts({ alert_type: type || undefined, unread_only: unreadOnly || undefined, limit: 200 })
    .then(r => setAlerts(r.data)).catch(() => {});
  useFocusEffect(useCallback(() => { load(); }, [type, unreadOnly]));

  const read = async (a) => {
    if (a.is_read) return;
    setAlerts(xs => xs.map(x => (x.id === a.id ? { ...x, is_read: true } : x)));
    markAlertRead(a.id).catch(() => {});
  };
  const readAll = () => Alert.alert(t("Mark all read"), t("Mark every alert as read?"), [
    { text: t("Cancel"), style: "cancel" },
    { text: t("Mark all read"), onPress: () => markAllRead().then(load).catch(e => Alert.alert(t("Error"), errText(e))) },
  ]);
  const unread = alerts.filter(a => !a.is_read).length;

  return (
    <View style={{ flex: 1 }}>
      <View style={st.bar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {[["", "All types"], ...Object.entries(ALERT_TYPES).map(([k, [l]]) => [k, l])].map(([k, l]) => (
            <TouchableOpacity key={k || "all"} onPress={() => setType(k)} style={[st.chip, type === k && st.chipOn]}>
              <Text style={[st.chipText, type === k && { color: "#fff" }]}>{t(l)}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 }}>
          <TouchableOpacity onPress={() => setUnreadOnly(!unreadOnly)} style={[st.chip, unreadOnly && st.chipOn]}>
            <Text style={[st.chipText, unreadOnly && { color: "#fff" }]}>{t("Unread only")}</Text>
          </TouchableOpacity>
          <View style={{ flex: 1 }} />
          <Button kind="outline" title={t("Mark all read")} onPress={readAll} disabled={!unread} style={{ height: 34 }} />
        </View>
      </View>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} colors={[C.brand]} />}>
        {alerts.map(a => {
          const [label, tone] = ALERT_TYPES[a.alert_type] || [a.alert_type, "gray"];
          return (
            <TouchableOpacity key={a.id} onPress={() => read(a)} style={[st.row, { borderLeftColor: BAR[tone] }, !a.is_read && { backgroundColor: "#FBFCFD" }]}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Badge tone={tone}>{t(label)}</Badge>
                <Text style={st.emp}>{a.employee_name}</Text>
                <View style={{ flex: 1 }} />
                {!a.is_read ? <Badge tone="red">{t("Unread")}</Badge> : <Badge tone="green">{t("Read")}</Badge>}
              </View>
              <Text style={st.msg}>{alertMessage(a.message)}</Text>
              <Text style={st.meta}>{fmtDayTime(a.created_at)}{a.battery_level != null ? ` · 🔋 ${a.battery_level}%` : ""}</Text>
            </TouchableOpacity>
          );
        })}
        {!alerts.length && <Empty>{t("No alerts match.")}</Empty>}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  bar: { backgroundColor: "#fff", padding: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, backgroundColor: "#EEF1F3" },
  chipOn: { backgroundColor: C.brand },
  chipText: { fontSize: 12, fontWeight: "700", color: C.muted },
  row: { backgroundColor: "#fff", paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#F0F2F4", borderLeftWidth: 4, gap: 4 },
  emp: { fontSize: 13, fontWeight: "700", color: C.ink },
  msg: { fontSize: 13, color: C.ink },
  meta: { fontSize: 11, color: C.muted },
});
