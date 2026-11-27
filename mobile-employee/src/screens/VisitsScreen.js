// Today's visits + start a visit (clients sorted by distance from the employee)
import React, { useCallback, useEffect, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, StyleSheet, Alert, Modal, TextInput, ActivityIndicator } from "react-native";
import { useFocusEffect, useNavigation, useRoute } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { Card, Button, Badge, Empty } from "../core/ui";
import { C } from "../core/theme";
import { getTodayVisits, listClients, startVisit } from "../core/api";
import { currentPosition } from "../core/device";
import { distanceM, errText, fmtDistance, fmtTime, fmtDuration } from "../core/format";

export default function VisitsScreen() {
  const { t } = useTranslation();
  const nav = useNavigation();
  const route = useRoute();
  const [visits, setVisits] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [picker, setPicker] = useState(false);
  const [clients, setClients] = useState([]);
  const [pos, setPos] = useState(null);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => getTodayVisits().then(r => setVisits(r.data)).catch(() => {});
  useFocusEffect(useCallback(() => { load(); }, []));
  useEffect(() => { if (route.params?.start) openPicker(); }, [route.params?.start]);

  const openPicker = async () => {
    setPicker(true);
    setQ("");
    listClients().then(r => setClients(r.data)).catch(e => Alert.alert(t("Error"), errText(e)));
    currentPosition().then(setPos).catch(() => setPos(null));
  };

  const withDistance = clients.map(c => ({
    ...c, dist: pos && c.latitude != null ? distanceM(pos.latitude, pos.longitude, Number(c.latitude), Number(c.longitude)) : null,
  }))
    .filter(c => !q || `${c.name} ${c.address || ""}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (a.dist ?? 1e12) - (b.dist ?? 1e12));

  const start = async (client) => {
    const active = visits.find(v => v.is_active);
    if (active) return Alert.alert(t("Visit in progress"), t("Finish your visit at {{name}} first.", { name: active.client }));
    setBusy(true);
    try {
      const p = pos || (await currentPosition());
      const r = await startVisit({ client_id: client.id, latitude: p.latitude, longitude: p.longitude });
      setPicker(false);
      await load();
      nav.navigate("VisitDetail", { id: r.data.visit_id });
    } catch (e) {
      Alert.alert(t("Error"), e.message === "location_denied" ? t("Location permission is needed to check in.") : errText(e, "Could not start the visit"));
    } finally { setBusy(false); }
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} colors={[C.brand]} />}
        contentContainerStyle={{ paddingBottom: 90 }}>
        <Card title={t("Today's visits")}>
          {visits.map(v => (
            <TouchableOpacity key={v.id} style={st.row} onPress={() => nav.navigate("VisitDetail", { id: v.id })}>
              <View style={{ flex: 1 }}>
                <Text style={st.title}>{v.client}</Text>
                <Text style={st.sub}>
                  {fmtTime(v.checked_in_at)}–{v.checked_out_at ? fmtTime(v.checked_out_at) : "…"}
                  {v.checked_out_at ? ` · ${fmtDuration((new Date(v.checked_out_at) - new Date(v.checked_in_at)) / 60000)}` : ""}
                  {v.rating ? ` · ${"★".repeat(v.rating)}` : ""}
                </Text>
              </View>
              {v.is_active ? <Badge tone="blue">{t("In progress")}</Badge> : <Badge tone="green">{t("Done")}</Badge>}
            </TouchableOpacity>
          ))}
          {!visits.length && <Empty>{t("No visits yet today")}</Empty>}
        </Card>
      </ScrollView>
      <View style={st.fab}><Button icon="＋" title={t("Start Visit")} onPress={openPicker} /></View>

      <Modal visible={picker} animationType="slide" onRequestClose={() => setPicker(false)}>
        <View style={{ flex: 1, backgroundColor: C.canvas }}>
          <View style={st.modalHead}>
            <Text style={st.modalTitle}>{t("Choose the client")}</Text>
            <TouchableOpacity onPress={() => setPicker(false)}><Text style={{ fontSize: 22, color: C.muted }}>✕</Text></TouchableOpacity>
          </View>
          <TextInput value={q} onChangeText={setQ} placeholder={t("Search…")} placeholderTextColor="#9AA4AD" style={st.search} />
          {!pos && <Text style={st.note}>{t("Locating you… clients will be sorted by distance.")}</Text>}
          <ScrollView keyboardShouldPersistTaps="handled">
            {withDistance.map(c => {
              const inside = c.dist != null && c.dist <= (c.geofence_radius || 200);
              return (
                <TouchableOpacity key={c.id} style={st.client} onPress={() => start(c)} disabled={busy}>
                  <View style={{ flex: 1 }}>
                    <Text style={st.title}>{c.name}</Text>
                    {c.address ? <Text style={st.sub}>{c.address}</Text> : null}
                  </View>
                  {inside ? <Badge tone="green">{t("You are here")}</Badge> : c.dist != null ? <Text style={st.dist}>{fmtDistance(c.dist)}</Text> : null}
                </TouchableOpacity>
              );
            })}
            {!withDistance.length && <Empty>{t("No clients found")}</Empty>}
          </ScrollView>
          {busy && <View style={st.busy}><ActivityIndicator size="large" color={C.brand} /></View>}
        </View>
      </Modal>
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#F0F2F4" },
  title: { fontSize: 15, fontWeight: "600", color: C.ink },
  sub: { fontSize: 12, color: C.muted, marginTop: 2 },
  fab: { position: "absolute", left: 12, right: 12, bottom: 12 },
  modalHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, paddingTop: 44, backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: C.line },
  modalTitle: { fontSize: 18, fontWeight: "800", color: C.ink },
  search: { margin: 12, height: 44, borderRadius: 8, borderWidth: 1, borderColor: C.line, backgroundColor: "#fff", paddingHorizontal: 12, fontSize: 15, color: C.ink },
  note: { marginHorizontal: 12, marginBottom: 6, fontSize: 12, color: C.muted },
  client: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#fff", marginHorizontal: 12, marginBottom: 8, padding: 14, borderRadius: 10, borderWidth: 1, borderColor: C.line },
  dist: { fontSize: 13, fontWeight: "700", color: C.brand },
  busy: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(255,255,255,0.6)", alignItems: "center", justifyContent: "center" },
});
