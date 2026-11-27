// Journey: pick an employee and a day → route on the map with start, client visits and end
import React, { useCallback, useEffect, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { useFocusEffect, useRoute } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { Card, Row, Empty } from "../core/ui";
import { C } from "../core/theme";
import { listEmployees, getRoute } from "../core/api";
import { fmtDay, fmtTime, fmtDuration, km, todayISO } from "../core/format";
import LeafletMap from "../core/LeafletMap";

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const shiftDay = (day, n) => { const d = new Date(day + "T00:00:00"); d.setDate(d.getDate() + n); return iso(d); };

export default function JourneyScreen() {
  const { t } = useTranslation();
  const params = useRoute().params;
  const [emps, setEmps] = useState([]);
  const [empId, setEmpId] = useState(params?.id || null);
  const [day, setDay] = useState(todayISO());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  useFocusEffect(useCallback(() => {
    listEmployees().then(r => {
      const f = r.data.filter(e => e.role === "field_employee" && e.is_active);
      setEmps(f);
      setEmpId(id => id || f[0]?.id || null);
    }).catch(() => {});
  }, []));
  useEffect(() => { if (params?.id) setEmpId(params.id); }, [params?.id]);
  useEffect(() => {
    if (!empId) return;
    setLoading(true);
    getRoute(empId, day).then(r => setData(r.data)).catch(() => setData(null)).finally(() => setLoading(false));
  }, [empId, day]);

  const pts = (data?.pings || []).filter(p => p.gps_enabled !== false);
  const line = pts.map(p => [Number(p.latitude), Number(p.longitude)]);
  const visits = data?.visits || [];
  const markers = [
    ...(pts.length ? [{ id: "s", lat: line[0][0], lng: line[0][1], color: C.green, text: "S", label: fmtTime(pts[0].recorded_at) }] : []),
    ...visits.filter(v => v.latitude != null).map((v, i) => ({ id: `v${i}`, lat: Number(v.latitude), lng: Number(v.longitude), color: C.amber, text: i + 1, label: v.client })),
    ...(pts.length > 1 ? [{ id: "e", lat: line[line.length - 1][0], lng: line[line.length - 1][1], color: C.green, text: "●", label: `${day === todayISO() && data?.shift?.is_active ? t("Now") : t("End")} ${fmtTime(pts[pts.length - 1].recorded_at)}` }] : []),
  ];
  const sh = data?.shift;

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
      <View style={st.bar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {emps.map(e => (
            <TouchableOpacity key={e.id} onPress={() => setEmpId(e.id)} style={[st.chip, empId === e.id && st.chipOn]}>
              <Text style={[st.chipText, empId === e.id && { color: "#fff" }]}>{e.full_name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <View style={st.days}>
          <TouchableOpacity style={st.dayBtn} onPress={() => setDay(shiftDay(day, -1))} accessibilityLabel={t("Previous day")}><Text style={st.dayArrow}>‹</Text></TouchableOpacity>
          <Text style={st.day}>{day === todayISO() ? t("Today") : fmtDay(day)}</Text>
          <TouchableOpacity style={[st.dayBtn, day >= todayISO() && { opacity: 0.3 }]} disabled={day >= todayISO()} onPress={() => setDay(shiftDay(day, 1))} accessibilityLabel={t("Next day")}><Text style={st.dayArrow}>›</Text></TouchableOpacity>
        </View>
      </View>

      <View style={st.kpis}>
        <View style={st.kpi}><Text style={st.kpiVal}>{sh ? fmtTime(sh.checked_in_at) : "—"}</Text><Text style={st.kpiLbl}>{t("Shift start")}</Text></View>
        <View style={st.kpi}><Text style={[st.kpiVal, sh?.is_active && { color: C.green }]}>{sh ? (sh.is_active ? t("Active") : fmtTime(sh.checked_out_at)) : "—"}</Text><Text style={st.kpiLbl}>{t("Shift end")}</Text></View>
        <View style={st.kpi}><Text style={st.kpiVal}>{data ? km(data.total_km) : "—"}</Text><Text style={st.kpiLbl}>{t("Distance")}</Text></View>
      </View>

      <Card>
        {loading ? <ActivityIndicator style={{ height: 300 }} color={C.brand} />
          : line.length || markers.length ? <LeafletMap line={line} markers={markers} style={{ height: 340 }} />
          : <Empty>{t("No GPS data for this day")}</Empty>}
      </Card>

      <Card title={t("{{stops}} stops · {{visits}} visits", { stops: markers.length, visits: visits.length })}>
        {pts.length > 0 && <Row label={`S  ${fmtTime(pts[0].recorded_at)}`} value={t("Start")} />}
        {visits.map((v, i) => (
          <Row key={i} label={`${i + 1}  ${fmtTime(v.checked_in_at)}–${v.checked_out_at ? fmtTime(v.checked_out_at) : "…"}`}
            value={`${v.client}${v.checked_out_at ? ` · ${fmtDuration((new Date(v.checked_out_at) - new Date(v.checked_in_at)) / 60000)}` : ""}${v.rating ? " " + "★".repeat(v.rating) : ""}`}
            valueStyle={{ color: "#9A6200" }} />
        ))}
        {pts.length > 1 && <Row label={`●  ${fmtTime(pts[pts.length - 1].recorded_at)}`} value={day === todayISO() && sh?.is_active ? t("Now") : t("End")} last />}
        {!pts.length && !visits.length && <Empty>{t("Nothing recorded")}</Empty>}
      </Card>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  bar: { backgroundColor: "#fff", padding: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, backgroundColor: "#EEF1F3" },
  chipOn: { backgroundColor: C.brand },
  chipText: { fontSize: 13, fontWeight: "600", color: C.muted },
  days: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 18, marginTop: 10 },
  dayBtn: { width: 40, height: 34, borderRadius: 8, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center" },
  dayArrow: { fontSize: 22, color: C.ink, lineHeight: 24 },
  day: { fontSize: 15, fontWeight: "700", color: C.ink, minWidth: 110, textAlign: "center" },
  kpis: { flexDirection: "row", gap: 8, marginHorizontal: 12, marginTop: 12 },
  kpi: { flex: 1, backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingVertical: 10, alignItems: "center" },
  kpiVal: { fontSize: 17, fontWeight: "800", color: C.ink },
  kpiLbl: { fontSize: 11, color: C.muted, marginTop: 2 },
});
