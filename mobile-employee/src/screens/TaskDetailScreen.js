// Task detail: start / complete, checklist, comment thread (staff + customer)
import React, { useCallback, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, TextInput } from "react-native";
import { useFocusEffect, useRoute } from "@react-navigation/native";
import { useTranslation } from "react-i18next";
import { Card, Button, Badge, Row, Empty } from "../core/ui";
import { C } from "../core/theme";
import { getTask, setTaskStatus, completeTask, addTaskComment, toggleChecklist } from "../core/api";
import { errText, fmtDay, fmtDayTime, roleLabel } from "../core/format";

const STATUS = { open: ["amber", "Open"], in_progress: ["blue", "In progress"], completed: ["green", "Done"], cancelled: ["gray", "Cancelled"] };
const PRIO = { high: "High", medium: "Medium", low: "Low" };

export default function TaskDetailScreen() {
  const { t } = useTranslation();
  const { id } = useRoute().params;
  const [task, setTask] = useState(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState("");

  const load = () => getTask(id).then(r => setTask(r.data)).catch(e => Alert.alert(t("Error"), errText(e)));
  useFocusEffect(useCallback(() => { load(); }, [id]));
  if (!task) return <ActivityIndicator style={{ marginTop: 40 }} color={C.brand} />;

  const run = async (key, fn) => { setBusy(key); try { await fn(); await load(); } catch (e) { Alert.alert(t("Error"), errText(e)); } finally { setBusy(""); } };
  const done = task.checklist.filter(c => c.is_done).length;
  const [tone, label] = STATUS[task.status] || STATUS.open;
  const finish = () => {
    const left = task.checklist.length - done;
    Alert.alert(t("Complete task"), left ? t("{{n}} checklist item(s) are not ticked. Complete anyway?", { n: left }) : t("Mark this task as done? Your manager and supervisor will see it."), [
      { text: t("Cancel"), style: "cancel" },
      { text: t("Complete"), onPress: () => run("done", () => completeTask(id)) },
    ]);
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 30 }}>
      <View style={st.head}>
        {task.requested_by_customer ? <Text style={st.customer}>{t("Requested by customer")} · {task.requested_by_name}</Text> : null}
        <Text style={st.title}>{task.title} {task.is_recurring ? "↻" : ""}</Text>
        <View style={{ flexDirection: "row", gap: 6, marginTop: 6 }}>
          <Badge tone={tone}>{t(label)}</Badge>
          <Badge tone={task.priority === "high" ? "red" : task.priority === "medium" ? "amber" : "green"}>{t(PRIO[task.priority])}</Badge>
        </View>
      </View>

      <Card>
        <Row label={t("Customer")} value={task.client_name || t("Internal")} />
        <Row label={t("Due date")} value={task.due_date ? fmtDay(task.due_date) : "—"} />
        <Row label={t("Assigned")} value={task.assignees.map(a => a.full_name).join(", ")} />
        <Row label={t("Created by")} value={task.created_by_name || task.requested_by_name} last />
        {task.description ? <Text style={st.desc}>{task.description}</Text> : null}
      </Card>

      {task.checklist.length > 0 && (
        <Card title={t("Checklist")} right={<Text style={st.meta}>{done}/{task.checklist.length}</Text>}>
          <View style={st.bar}><View style={[st.fill, { width: `${(done / task.checklist.length) * 100}%` }]} /></View>
          {task.checklist.map(c => (
            <TouchableOpacity key={c.id} style={st.check} disabled={task.status === "completed" || !!busy}
              onPress={() => run(`c${c.id}`, () => toggleChecklist(c.id, !c.is_done))}>
              <View style={[st.box, c.is_done && st.boxOn]}>{c.is_done ? <Text style={{ color: "#fff", fontWeight: "800" }}>✓</Text> : null}</View>
              <Text style={[st.body, c.is_done && { color: C.muted, textDecorationLine: "line-through" }]}>{c.item}</Text>
              {busy === `c${c.id}` && <ActivityIndicator size="small" color={C.brand} />}
            </TouchableOpacity>
          ))}
        </Card>
      )}

      {task.status !== "completed" && task.status !== "cancelled" && (
        <View style={{ flexDirection: "row", gap: 8, marginHorizontal: 12, marginTop: 12 }}>
          {task.status === "open" && <Button style={{ flex: 1 }} kind="outline" icon="▶" title={t("Start")} loading={busy === "start"} onPress={() => run("start", () => setTaskStatus(id, "in_progress"))} />}
          <Button style={{ flex: 1 }} kind="success" icon="✓" title={t("Complete")} loading={busy === "done"} onPress={finish} />
        </View>
      )}

      <Card title={`${t("Comments")} (${task.comments.length})`}>
        {task.comments.map(c => (
          <View key={c.id} style={[st.comment, c.author_role === "customer" && { backgroundColor: C.brandLight }]}>
            <Text style={st.author}>{c.author} <Text style={st.meta}>({roleLabel(c.author_role) || t("Customer")})</Text></Text>
            <Text style={st.body}>{c.content}</Text>
            <Text style={st.meta}>{fmtDayTime(c.posted_at)}</Text>
          </View>
        ))}
        {!task.comments.length && <Empty>{t("No comments yet.")}</Empty>}
        <View style={{ flexDirection: "row", gap: 8, padding: 12 }}>
          <TextInput value={comment} onChangeText={setComment} placeholder={t("Write a comment…")} placeholderTextColor="#9AA4AD" style={st.input} />
          <Button title={t("Send")} style={{ height: 44 }} loading={busy === "comment"}
            onPress={() => comment.trim() && run("comment", async () => { await addTaskComment(id, comment.trim()); setComment(""); })} />
        </View>
      </Card>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  head: { backgroundColor: "#fff", padding: 14, borderBottomWidth: 1, borderBottomColor: C.line },
  customer: { fontSize: 12, fontWeight: "700", color: C.brand, marginBottom: 2 },
  title: { fontSize: 19, fontWeight: "800", color: C.ink },
  desc: { padding: 14, fontSize: 14, color: C.ink, lineHeight: 20 },
  meta: { fontSize: 11, color: C.muted },
  bar: { height: 4, backgroundColor: "#E5E9EC", margin: 14, marginBottom: 4, borderRadius: 2 },
  fill: { height: 4, backgroundColor: C.brand, borderRadius: 2 },
  check: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
  box: { width: 22, height: 22, borderRadius: 5, borderWidth: 2, borderColor: C.line, alignItems: "center", justifyContent: "center" },
  boxOn: { backgroundColor: C.green, borderColor: C.green },
  body: { fontSize: 14, color: C.ink, flex: 1 },
  comment: { paddingHorizontal: 14, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: "#F0F2F4", gap: 2 },
  author: { fontSize: 13, fontWeight: "700", color: C.ink },
  input: { flex: 1, height: 44, borderWidth: 1, borderColor: C.line, borderRadius: 8, paddingHorizontal: 10, fontSize: 14, color: C.ink, backgroundColor: "#fff" },
});
