// HR home: KPIs, live team map, latest alerts
import React, { useCallback, useState } from "react";
import { View, Text, ScrollView, RefreshControl, TouchableOpacity, StyleSheet } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { Card, Badge, Empty } from "../core/ui";
import { C, initials } from "../core/theme";
import { getTeamStatus, getAlerts, getMe } from "../core/api";
import { alertMessage, ALERT_TYPES } from "../core/alertText";
import { fmtTime } from "../core/format";
import { STATUS, statusOf } from "../core/teamStatus";
import LeafletMap from "../core/LeafletMap";

export default function HomeScreen() {
  const { t } = useTranslation();
  const nav = useNavigation();
  const [me, setMe] = useState(null);
  const [team, setTeam] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    const [m, tm, al] = await Promise.all([
      getMe().catch(() => null), getTeamStatus().catch(() => null), getAlerts({ unread_only: true, limit: 5 }).catch(() => null),
    ]);
    if (m) setMe(m.data);
    if (tm) setTeam(tm.data);
    if (al) setAlerts(al.data);
  };
  useFocusEffect(useCallback(() => {
    load();
    const i = setInterval(load, 30000);
    return () => clearInterval(i);
  }, []));

  const count = (k) => team.filter(e => statusOf(e) === k).length;
  const kpis = [
    [count("active") + count("low_battery"), "On shift", C.green],
    [count("not_checked_in"), "Not checked in", C.amber],
    [count("gps_off"), "GPS off", C.red],
    [team.reduce((s, e) => s + Number(e.visits_today || 0), 0), "Visits today", C.brand],
  ];
  const markers = team.filter(e => e.latitude != null && e.shift_active).map(e => ({
    id: e.id, lat: Number(e.latitude), lng: Number(e.longitude), color: STATUS[statusOf(e)][2], text: initials(e.full_name), label: e.full_name.split(" ")[0],
  }));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.canvas }} edges={["top"]}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} colors={[C.brand]} />}
        contentContainerStyle={{ paddingBottom: 20 }}>
        <View style={st.head}>
          <Text style={st.sub}>{me?.tenant_name}</Text>
          <Text style={st.name}>{t("Hello, {{name}}", { name: me?.full_name?.split(" ")[0] || "" })}</Text>
        </View>

        <View style={st.kpis}>
          {kpis.map(([v, l, c]) => (
            <TouchableOpacity key={l} style={st.kpi} onPress={() => nav.navigate("Team")}>
              <Text style={[st.kpiVal, { color: c }]}>{v}</Text>
              <Text style={st.kpiLbl}>{t(l)}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Card title={t("Live map")} right={<Text style={st.meta}>{t("{{n}} on shift", { n: markers.length })}</Text>}>
          <LeafletMap markers={markers} onMarkerPress={id => nav.navigate("Employee", { id: Number(id) })} style={{ height: 260 }} />
        </Card>

        <Card title={t("Unread alerts")} right={<Text style={st.link} onPress={() => nav.navigate("Alerts")}>{t("View all")}</Text>}>
          {alerts.map(a => {
            const [label, tone] = ALERT_TYPES[a.alert_type] || [a.alert_type, "gray"];
            return (
              <View key={a.id} style={st.alert}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Badge tone={tone}>{t(label)}</Badge>
                  <Text style={st.meta}>{fmtTime(a.created_at)}</Text>
                </View>
                <Text style={st.body}>{alertMessage(a.message)}</Text>
              </View>
            );
          })}
          {!alerts.length && <Empty>{t("No unread alerts")}</Empty>}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  head: { backgroundColor: "#fff", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line },
  sub: { fontSize: 12, color: C.muted },
  name: { fontSize: 22, fontWeight: "800", color: C.ink },
  kpis: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginHorizontal: 12, marginTop: 12 },
  kpi: { width: "48.5%", backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 12 },
  kpiVal: { fontSize: 26, fontWeight: "800" },
  kpiLbl: { fontSize: 12, color: C.muted, marginTop: 2 },
  meta: { fontSize: 11, color: C.muted },
  link: { color: C.brand, fontSize: 12, fontWeight: "700" },
  alert: { paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#F0F2F4", gap: 4 },
  body: { fontSize: 13, color: C.ink },
});
