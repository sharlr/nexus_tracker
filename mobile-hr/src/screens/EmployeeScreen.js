// One employee: live status, today's route on the map, KPIs, visits, call / open journey
import React, { useCallback, useState } from "react";
import { View, Text, ScrollView, StyleSheet, Linking, ActivityIndicator } from "react-native";
import { useFocusEffect, useNavigation, useRoute } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { Card, Row, Button, Avatar, Badge, Empty } from "../core/ui";
import { C } from "../core/theme";
import { listEmployees, getLiveStatus, getRoute } from "../core/api";
import { fmtTime, fmtDuration, km, minutesSince, roleLabel, todayISO, empCode } from "../core/format";
import LeafletMap from "../core/LeafletMap";

let employeesCache = null;

export default function EmployeeScreen() {
  const { t } = useTranslation();
  const nav = useNavigation();
  const { id } = useRoute().params;
  const [emp, setEmp] = useState(null);
  const [live, setLive] = useState(null);
  const [route, setRoute] = useState(null);

  useFocusEffect(useCallback(() => {
    (async () => {
      if (!employeesCache) employeesCache = (await listEmployees()).data;
      const e = employeesCache.find(x => x.id === id);
      setEmp(e);
      nav.setOptions({ title: e?.full_name || t("Employee") });
    })().catch(() => {});
    getLiveStatus(id).then(r => setLive(r.data)).catch(() => {});
    getRoute(id, todayISO()).then(r => setRoute(r.data)).catch(() => {});
  }, [id]));

  if (!emp) return <ActivityIndicator style={{ marginTop: 40 }} color={C.brand} />;
  const p = live?.last_ping;
  const sh = live?.shift;
  const line = (route?.pings || []).filter(x => x.gps_enabled !== false).map(x => [Number(x.latitude), Number(x.longitude)]);
  const markers = [
    ...(route?.visits || []).filter(v => v.latitude != null).map((v, i) => ({ id: `v${v.id}`, lat: Number(v.latitude), lng: Number(v.longitude), color: C.amber, text: i + 1, label: v.client })),
    ...(p ? [{ id: "now", lat: Number(p.latitude), lng: Number(p.longitude), color: sh?.is_active ? C.green : "#8D99A6", text: "●", label: fmtTime(p.recorded_at) }] : []),
  ];

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
      <View style={st.top}>
        <Avatar id={emp.id} name={emp.full_name} size={56} />
        <View style={{ flex: 1 }}>
          <Text style={st.name}>{emp.full_name}</Text>
          <Text style={st.sub}>{roleLabel(emp.role)} · {empCode(emp.id)}</Text>
          <View style={{ flexDirection: "row", gap: 6, marginTop: 4 }}>
            {sh?.is_active ? <Badge tone="green">{t("On shift")}</Badge> : sh?.checked_out_at ? <Badge>{t("Checked out")}</Badge> : <Badge tone="amber">{t("Not checked in")}</Badge>}
            {p?.gps_enabled === false && <Badge tone="red">{t("GPS off")}</Badge>}
          </View>
        </View>
      </View>

      <View style={st.kpis}>
        <View style={st.kpi}><Text style={st.kpiVal}>{route ? km(route.total_km) : "—"}</Text><Text style={st.kpiLbl}>{t("Distance")}</Text></View>
        <View style={st.kpi}><Text style={st.kpiVal}>{sh ? fmtDuration(sh.is_active ? minutesSince(sh.checked_in_at) : sh.total_minutes) : "—"}</Text><Text style={st.kpiLbl}>{t("Worked")}</Text></View>
        <View style={st.kpi}><Text style={st.kpiVal}>{route?.visits?.length ?? 0}</Text><Text style={st.kpiLbl}>{t("Visits")}</Text></View>
      </View>

      <Card title={t("Today's route")}>
        {line.length || markers.length ? <LeafletMap line={line} markers={markers} style={{ height: 240 }} /> : <Empty>{t("No GPS data today")}</Empty>}
      </Card>

      <Card title={t("Live status")}>
        <Row label={t("Check-in")} value={sh?.checked_in_at ? fmtTime(sh.checked_in_at) : "—"} />
        <Row label={t("Check-out")} value={sh?.checked_out_at ? fmtTime(sh.checked_out_at) : sh?.is_active ? t("On shift") : "—"} />
        <Row label={t("Last position")} value={p ? fmtTime(p.recorded_at) : "—"} />
        <Row label={t("Battery")} value={p?.battery_level != null ? `${p.battery_level}%` : "—"} valueStyle={{ color: (p?.battery_level ?? 100) <= 20 ? C.red : C.green }} />
        <Row label={t("Shift (today)")} value={live?.duty ? (live.duty.duty_type === "off" ? t("Day off") : `${String(live.duty.start_time).slice(0, 5)} – ${String(live.duty.end_time).slice(0, 5)}`) : t("Not scheduled")} last />
      </Card>

      <Card title={t("Today's visits")}>
        {(route?.visits || []).map(v => (
          <Row key={v.id} label={`${fmtTime(v.checked_in_at)}–${v.checked_out_at ? fmtTime(v.checked_out_at) : "…"}`} value={`${v.client}${v.rating ? "  " + "★".repeat(v.rating) : ""}`} />
        ))}
        {!route?.visits?.length && <Empty>{t("No visits yet today")}</Empty>}
      </Card>

      <Card>
        <Row label={t("Department")} value={emp.department} />
        <Row label={t("Branch")} value={emp.branch} />
        <Row label={t("Reports to")} value={emp.supervisor_name} />
        <Row label={t("Phone")} value={emp.phone} last />
      </Card>

      <View style={{ flexDirection: "row", gap: 8, marginHorizontal: 12, marginTop: 14 }}>
        {emp.phone ? <Button style={{ flex: 1 }} kind="outline" icon="📞" title={t("Call")} onPress={() => Linking.openURL(`tel:${emp.phone.replace(/\s+/g, "")}`)} /> : null}
        <Button style={{ flex: 1 }} icon="🗺️" title={t("Journey")} onPress={() => nav.navigate("Main", { screen: "Journey", params: { id: emp.id } })} />
      </View>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#fff", padding: 14, borderBottomWidth: 1, borderBottomColor: C.line },
  name: { fontSize: 18, fontWeight: "800", color: C.ink },
  sub: { fontSize: 12, color: C.muted },
  kpis: { flexDirection: "row", gap: 8, marginHorizontal: 12, marginTop: 12 },
  kpi: { flex: 1, backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingVertical: 10, alignItems: "center" },
  kpiVal: { fontSize: 17, fontWeight: "800", color: C.ink },
  kpiLbl: { fontSize: 11, color: C.muted, marginTop: 2 },
});
