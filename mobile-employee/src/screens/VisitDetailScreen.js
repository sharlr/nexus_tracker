// Visit: comments, photos, materials, and the "Complete Visit" form (rating, notes, signature)
import React, { useCallback, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, Image, StyleSheet, Alert, ActivityIndicator, TextInput } from "react-native";
import { useFocusEffect, useNavigation, useRoute } from "@react-navigation/native";
import * as ImagePicker from "expo-image-picker";
import { useTranslation } from "react-i18next";
import { Card, Button, Badge, Field, Stars, Empty } from "../core/ui";
import { C } from "../core/theme";
import { getVisitFull, addVisitComment, addMaterials, addPhoto, addSignature, endVisit } from "../core/api";
import { currentPosition } from "../core/device";
import { getConnection } from "../core/session";
import { errText, fmtTime, fmtDuration, num } from "../core/format";
import SignaturePad from "../core/SignaturePad";

const UNITS = ["pcs", "box", "kg", "L", "svc"];
const RATING_LABEL = ["", "Poor", "Fair", "Good", "Very Good", "Excellent"];

export default function VisitDetailScreen() {
  const { t } = useTranslation();
  const nav = useNavigation();
  const { id } = useRoute().params;
  const [data, setData] = useState(null);
  const [site, setSite] = useState("");
  const [comment, setComment] = useState("");
  const [item, setItem] = useState({ name: "", qty: "1", unit: "pcs" });
  const [rating, setRating] = useState(0);
  const [notes, setNotes] = useState("");
  const [signature, setSignature] = useState(null);
  const [busy, setBusy] = useState("");

  const load = () => getVisitFull(id).then(r => {
    setData(r.data);
    nav.setOptions({ title: r.data.visit.client_name });
  }).catch(e => Alert.alert(t("Error"), errText(e)));
  useFocusEffect(useCallback(() => { load(); getConnection().then(c => setSite(c.site)); }, [id]));

  if (!data) return <ActivityIndicator style={{ marginTop: 40 }} color={C.brand} />;
  const v = data.visit;
  const active = v.is_active && !v.checked_out_at;
  const run = async (key, fn) => { setBusy(key); try { await fn(); await load(); } catch (e) { Alert.alert(t("Error"), errText(e)); } finally { setBusy(""); } };

  const sendComment = () => comment.trim() && run("comment", async () => { await addVisitComment(id, comment.trim()); setComment(""); });
  const addItem = () => {
    const q = parseFloat(item.qty.replace(",", "."));
    if (!item.name.trim() || !(q > 0)) return Alert.alert(t("Enter the item name and a quantity"));
    run("item", async () => { await addMaterials(id, [{ item_name: item.name.trim(), quantity: q, unit: item.unit }]); setItem({ name: "", qty: "1", unit: item.unit }); });
  };
  const photo = async (fromCamera) => {
    const perm = fromCamera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== "granted") return Alert.alert(t("Permission needed"), t("Allow access in the phone settings."));
    const res = fromCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.6 })
      : await ImagePicker.launchImageLibraryAsync({ quality: 0.6, mediaTypes: ImagePicker.MediaTypeOptions.Images });
    if (res.canceled) return;
    const pos = await currentPosition().catch(() => null);
    run("photo", () => addPhoto(id, res.assets[0].uri, pos?.latitude, pos?.longitude));
  };
  const complete = () => {
    if (!rating) return Alert.alert(t("Rate the visit"), t("Choose 1 to 5 stars before completing."));
    Alert.alert(t("Complete Visit"), t("Finish this visit now?"), [
      { text: t("Cancel"), style: "cancel" },
      { text: t("Complete Visit"), onPress: () => run("complete", async () => {
        const pos = await currentPosition();
        let signature_url = null;
        if (signature) signature_url = (await addSignature(id, signature)).data.signature_url;
        await endVisit(id, { rating, notes: notes.trim() || null, latitude: pos.latitude, longitude: pos.longitude, signature_url });
        Alert.alert(t("Visit completed"), "", [{ text: "OK", onPress: () => nav.goBack() }]);
      }) },
    ]);
  };

  const minutes = ((v.checked_out_at ? new Date(v.checked_out_at) : new Date()) - new Date(v.checked_in_at)) / 60000;

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 30 }}>
      <View style={st.head}>
        <Text style={st.client}>📋 {v.client_name}</Text>
        <Text style={st.sub}>{fmtTime(v.checked_in_at)}–{v.checked_out_at ? fmtTime(v.checked_out_at) : "…"} · {fmtDuration(minutes)}</Text>
        {active ? <Badge tone="blue">{t("In progress")}</Badge> : <Badge tone="green">{t("Done")}</Badge>}
      </View>

      <Card title={t("Rating")}>
        <View style={{ padding: 14 }}>
          <Stars value={active ? rating : v.rating} onChange={active ? setRating : undefined} />
          <Text style={st.sub}>{t(RATING_LABEL[(active ? rating : v.rating) || 0] || "")}</Text>
        </View>
      </Card>

      <Card title={t("Visit notes")}>
        <View style={{ padding: 14, paddingBottom: 2 }}>
          {active ? <Field value={notes} onChangeText={setNotes} multiline placeholder={t("What was done, what the client said…")} />
            : <Text style={st.body}>{v.notes || "—"}</Text>}
        </View>
      </Card>

      <Card title={t("Materials & services")}>
        {data.materials.map(m => (
          <View key={m.id} style={st.mat}><Text style={st.body}>{m.item_name}</Text><Text style={st.sub}>{num(m.quantity, Number(m.quantity) % 1 ? 1 : 0)} {m.unit || ""}</Text></View>
        ))}
        {!data.materials.length && <Empty>{t("None recorded.")}</Empty>}
        {active && (
          <View style={{ padding: 12 }}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TextInput value={item.name} onChangeText={x => setItem({ ...item, name: x })} placeholder={t("Item or service")} placeholderTextColor="#9AA4AD" style={[st.input, { flex: 1 }]} />
              <TextInput value={item.qty} onChangeText={x => setItem({ ...item, qty: x })} keyboardType="decimal-pad" style={[st.input, { width: 64, textAlign: "center" }]} />
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginVertical: 8 }}>
              {UNITS.map(u => (
                <TouchableOpacity key={u} onPress={() => setItem({ ...item, unit: u })} style={[st.chip, item.unit === u && st.chipOn]}>
                  <Text style={{ color: item.unit === u ? "#fff" : C.muted, fontWeight: "600" }}>{t(u)}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Button kind="outline" title={`+ ${t("Add item")}`} onPress={addItem} loading={busy === "item"} />
          </View>
        )}
      </Card>

      <Card title={`${t("Photos")} (${data.photos.length})${v.signature_url ? ` · ${t("signature")} ✓` : ""}`}>
        <ScrollView horizontal contentContainerStyle={{ padding: 12, gap: 8 }}>
          {data.photos.map(p => <Image key={p.id} source={{ uri: site + p.file_url }} style={st.photo} />)}
          {v.signature_url ? <Image source={{ uri: site + v.signature_url }} style={[st.photo, { resizeMode: "contain", backgroundColor: "#fff" }]} /> : null}
          {active && (
            <>
              <TouchableOpacity style={st.add} onPress={() => photo(true)}><Text style={{ fontSize: 24 }}>📷</Text><Text style={st.sub}>{t("Camera")}</Text></TouchableOpacity>
              <TouchableOpacity style={st.add} onPress={() => photo(false)}><Text style={{ fontSize: 24 }}>🖼️</Text><Text style={st.sub}>{t("Gallery")}</Text></TouchableOpacity>
            </>
          )}
          {busy === "photo" && <ActivityIndicator color={C.brand} />}
        </ScrollView>
      </Card>

      {active && (
        <Card title={t("Customer signature")}>
          <View style={{ padding: 12 }}>
            {signature ? (
              <View>
                <Image source={{ uri: signature }} style={{ height: 120, resizeMode: "contain", backgroundColor: "#fff" }} />
                <Button kind="outline" title={t("Sign again")} onPress={() => setSignature(null)} style={{ height: 40, marginTop: 8 }} />
              </View>
            ) : <SignaturePad onSaved={setSignature} />}
            <Text style={[st.sub, { marginTop: 6 }]}>{signature ? `✍️ ${t("Captured")}` : t("Ask the client to sign above, then tap “Use signature”.")}</Text>
          </View>
        </Card>
      )}

      <Card title={`${t("Comments")} (${data.comments.length})`}>
        {data.comments.map(c => (
          <View key={c.id} style={st.comment}>
            <Text style={st.sub}>{c.author} · {fmtTime(c.posted_at)}</Text>
            <Text style={st.body}>{c.content}</Text>
          </View>
        ))}
        <View style={{ flexDirection: "row", gap: 8, padding: 12 }}>
          <TextInput value={comment} onChangeText={setComment} placeholder={t("Write a comment…")} placeholderTextColor="#9AA4AD" style={[st.input, { flex: 1 }]} />
          <Button title={t("Send")} onPress={sendComment} loading={busy === "comment"} style={{ height: 44 }} />
        </View>
      </Card>

      {active && <Button kind="success" icon="✓" title={t("Complete Visit")} onPress={complete} loading={busy === "complete"} style={{ marginHorizontal: 12, marginTop: 16 }} />}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  head: { backgroundColor: C.brandLight, borderBottomWidth: 1, borderBottomColor: "#BBD9F8", padding: 14, gap: 4 },
  client: { fontSize: 18, fontWeight: "800", color: C.brandDark },
  sub: { fontSize: 12, color: C.muted, marginTop: 2 },
  body: { fontSize: 14, color: C.ink },
  mat: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#F0F2F4" },
  input: { height: 44, borderWidth: 1, borderColor: C.line, borderRadius: 8, paddingHorizontal: 10, fontSize: 14, color: C.ink, backgroundColor: "#fff" },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, borderWidth: 1, borderColor: C.line },
  chipOn: { backgroundColor: C.brand, borderColor: C.brand },
  photo: { width: 96, height: 96, borderRadius: 8, backgroundColor: "#EEF1F3" },
  add: { width: 96, height: 96, borderRadius: 8, borderWidth: 1, borderStyle: "dashed", borderColor: C.line, alignItems: "center", justifyContent: "center", backgroundColor: "#fff" },
  comment: { paddingHorizontal: 14, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: "#F0F2F4" },
});
