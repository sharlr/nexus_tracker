// Home dashboard (guide: greeting, background-GPS banner, KM / hours / visits, quick actions, today's tasks + visits)
import React, { useCallback, useState } from "react";
import { View, Text, ScrollView, RefreshControl, TouchableOpacity, StyleSheet } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Location from "expo-location";
import NetInfo from "@react-native-community/netinfo";
import { useTranslation } from "react-i18next";
import { Card, Button, Badge, Avatar, Empty } from "../core/ui";
import { C } from "../core/theme";
import { getMyRoute, getTodayVisits, listTasks, sendPing } from "../core/api";
import { refreshProfile } from "../core/profile";
import { fmtTime, fmtDuration, minutesSince, num, todayISO } from "../core/format";
import { queueSize } from "../core/offlineQueue";
import { isTracking, shouldTrack, startTracking, flushQueue } from "../tasks/gpsTask";
import { telemetry } from "../core/device";

export default function HomeScreen() {
  const { t } = useTranslation();
  const nav = useNavigation();
  const [me, setMe] = useState(null);
  const [shift, setShift] = useState(null);
  const [km, setKm] = useState(0);
  const [visits, setVisits] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [gps, setGps] = useState({ state: "checking" });
  const [online, setOnline] = useState(true);
  const [queued, setQueued] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const p = await refreshProfile();
      setMe(p.me); setShift(p.shift);
      const [route, v, tk] = await Promise.all([
        getMyRoute(p.me.id, todayISO()).catch(() => ({ data: { total_km: 0 } })),
        getTodayVisits().catch(() => ({ data: [] })),
        listTasks().catch(() => ({ data: [] })),
      ]);
      setKm(route.data.total_km || 0);
      setVisits(v.data);
      setTasks(tk.data.filter(x => x.status === "open" || x.status === "in_progress").slice(0, 5));
    } catch { /* offline: keep what is on screen */ }

    const services = await Location.hasServicesEnabledAsync().catch(() => true);
    const perm = await Location.getBackgroundPermissionsAsync().catch(() => ({ status: "undetermined" }));
    const active = await shouldTrack();
    let running = await isTracking();
    if (!running && perm.status === "granted") running = (await startTracking().catch(() => "")) === "running";
    setGps({ state: !services ? "off" : perm.status !== "granted" ? "permission" : active && running ? "on" : "paused" });
    // GPS switched off during a shift → tell the server so the GPS-off alert fires
    if (!services && active) {
      const last = await Location.getLastKnownPositionAsync().catch(() => null);
      if (last) sendPing({ latitude: last.coords.latitude, longitude: last.coords.longitude, ...(await telemetry()), gps_enabled: false }).catch(() => {});
    }
    setQueued(await queueSize());
  };

  useFocusEffect(useCallback(() => {
    load();
    const unsub = NetInfo.addEventListener(s => {
      setOnline(!!s.isConnected);
      if (s.isConnected) flushQueue().then(queueSize).then(setQueued).catch(() => {});
    });
    return unsub;
  }, []));

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };
  const hours = shift ? (shift.is_active ? minutesSince(shift.checked_in_at) : shift.total_minutes) : 0;
  const hello = new Date().getHours() < 12 ? t("Good morning,") : new Date().getHours() < 18 ? t("Good afternoon,") : t("Good evening,");
  const GPS = {
    on: [C.greenLight, "#1E7B34", t("Background GPS active · location recorded every 10 m")],
    paused: ["#EEF1F3", C.muted, t("Outside duty hours — GPS paused")],
    permission: [C.amberLight, "#9A6200", t("Allow location “All the time” so your route is recorded")],
    off: [C.redLight, "#B42323", t("GPS is switched off on this phone — turn it on")],
    checking: ["#EEF1F3", C.muted, "…"],
  }[gps.state];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.canvas }} edges={["top"]}>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[C.brand]} />}>
        <View style={st.head}>
          <View style={{ flex: 1 }}>
            <Text style={st.hello}>{hello}</Text>
            <Text style={st.name}>{me?.full_name?.split(" ")[0] || ""}</Text>
          </View>
          {me && <TouchableOpacity onPress={() => nav.navigate("Profile")}><Avatar id={me.id} name={me.full_name} size={44} /></TouchableOpacity>}
        </View>

        <TouchableOpacity activeOpacity={0.8} onPress={() => gps.state === "permission" && Location.requestBackgroundPermissionsAsync().then(load)}
          style={[st.banner, { backgroundColor: GPS[0] }]}>
          <View style={[st.dot, { backgroundColor: GPS[1] }]} />
          <Text style={[st.bannerText, { color: GPS[1] }]}>{GPS[2]}</Text>
        </TouchableOpacity>
        {(!online || queued > 0) && (
          <View style={[st.banner, { backgroundColor: C.amberLight }]}>
            <Text style={[st.bannerText, { color: "#9A6200" }]}>
              {!online ? t("Offline — positions are saved on the phone") : ""}{queued > 0 ? `${!online ? " · " : ""}${t("{{n}} position(s) waiting to upload", { n: queued })}` : ""}
            </Text>
          </View>
        )}

        <View style={st.stats}>
          <View style={st.stat}><Text style={st.statVal}>{num(km)}</Text><Text style={st.statLbl}>km</Text></View>
          <View style={st.stat}><Text style={st.statVal}>{fmtDuration(hours)}</Text><Text style={st.statLbl}>{t("worked")}</Text></View>
          <View style={st.stat}><Text style={st.statVal}>{visits.length}</Text><Text style={st.statLbl}>{t("visits")}</Text></View>
        </View>

        <View style={st.actions}>
          <Button style={{ flex: 1 }} icon="📍" title={shift?.is_active ? t("Check Out") : t("Check In")} onPress={() => nav.navigate("CheckIn")} />
          <Button style={{ flex: 1 }} kind="outline" icon="📋" title={t("Start Visit")} disabled={me?.feat_visits === false}
            onPress={() => nav.navigate("Visits", { start: Date.now() })} />
        </View>

        <Card title={t("Today's tasks")} right={<Text style={st.link} onPress={() => nav.navigate("Tasks")}>{t("{{n}} open", { n: tasks.length })}</Text>}>
          {tasks.map(x => (
            <TouchableOpacity key={x.id} onPress={() => nav.navigate("TaskDetail", { id: x.id })}
              style={[st.item, { borderLeftColor: x.priority === "high" ? C.red : x.priority === "medium" ? C.amber : C.green }]}>
              <Text style={st.itemTitle} numberOfLines={1}>{x.title}</Text>
              <Text style={st.itemSub}>{x.client_name || t("Internal")}{x.due_date ? ` · ${x.due_date === todayISO() ? t("Due today") : x.due_date}` : ""}</Text>
            </TouchableOpacity>
          ))}
          {!tasks.length && <Empty>{t("No open tasks")}</Empty>}
        </Card>

        <Card title={t("Today's visits")} style={{ marginBottom: 16 }}>
          {visits.map(v => (
            <TouchableOpacity key={v.id} style={st.visit} onPress={() => nav.navigate("VisitDetail", { id: v.id })}>
              <View style={[st.dot, { backgroundColor: v.is_active ? C.brand : C.green }]} />
              <View style={{ flex: 1 }}>
                <Text style={st.itemTitle}>{v.client}</Text>
                <Text style={st.itemSub}>{fmtTime(v.checked_in_at)}–{v.checked_out_at ? fmtTime(v.checked_out_at) : "…"}</Text>
              </View>
              {v.is_active ? <Badge tone="blue">{t("In progress")}</Badge> : <Badge tone="green">{t("Done")}</Badge>}
            </TouchableOpacity>
          ))}
          {!visits.length && <Empty>{t("No visits yet today")}</Empty>}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingTop: 12, paddingBottom: 6, backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: C.line },
  hello: { fontSize: 12, color: C.muted },
  name: { fontSize: 22, fontWeight: "800", color: C.ink },
  banner: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 12, marginTop: 10, padding: 10, borderRadius: 8 },
  bannerText: { fontSize: 12, fontWeight: "600", flex: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  stats: { flexDirection: "row", gap: 8, marginHorizontal: 12, marginTop: 10 },
  stat: { flex: 1, backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingVertical: 12, alignItems: "center" },
  statVal: { fontSize: 20, fontWeight: "800", color: C.ink },
  statLbl: { fontSize: 11, color: C.muted, marginTop: 2 },
  actions: { flexDirection: "row", gap: 8, marginHorizontal: 12, marginTop: 10 },
  link: { color: C.brand, fontSize: 12, fontWeight: "600" },
  item: { marginHorizontal: 12, marginVertical: 6, paddingLeft: 10, borderLeftWidth: 3 },
  itemTitle: { fontSize: 14, fontWeight: "600", color: C.ink },
  itemSub: { fontSize: 12, color: C.muted, marginTop: 1 },
  visit: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#F0F2F4" },
});
