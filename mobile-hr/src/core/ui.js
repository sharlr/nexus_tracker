// Shared UI building blocks (guide style: white cards, #D1D8DD borders, #2490EF actions)
import React from "react";
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet, TextInput } from "react-native";
import { useTranslation } from "react-i18next";
import { C, avatarColor, initials } from "./theme";

export function Card({ children, style, title, right }) {
  return (
    <View style={[s.card, style]}>
      {title ? (
        <View style={s.cardHead}>
          <Text style={s.cardTitle}>{title}</Text>
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function Button({ title, onPress, kind = "primary", loading, disabled, style, icon }) {
  const k = BTN[kind];
  return (
    <TouchableOpacity accessibilityRole="button" onPress={onPress} disabled={disabled || loading}
      style={[s.btn, { backgroundColor: k.bg, borderColor: k.border }, (disabled || loading) && { opacity: 0.55 }, style]}>
      {loading ? <ActivityIndicator color={k.fg} /> : (
        <Text style={[s.btnText, { color: k.fg }]}>{icon ? `${icon}  ` : ""}{title}</Text>
      )}
    </TouchableOpacity>
  );
}
const BTN = {
  primary: { bg: C.brand, fg: "#fff", border: C.brand },
  outline: { bg: "#fff", fg: C.ink, border: C.line },
  success: { bg: C.green, fg: "#fff", border: C.green },
  danger: { bg: "#fff", fg: C.red, border: "#F5B5B5" },
  dangerSolid: { bg: C.red, fg: "#fff", border: C.red },
};

const TONES = {
  green: [C.greenLight, "#1E7B34"], blue: [C.brandLight, C.brandDark], amber: [C.amberLight, "#9A6200"],
  red: [C.redLight, "#B42323"], gray: ["#EEF1F3", C.muted], purple: ["#EFEBFF", "#5B43D6"],
};
export function Badge({ tone = "gray", children }) {
  const [bg, fg] = TONES[tone] || TONES.gray;
  return <Text style={[s.badge, { backgroundColor: bg, color: fg }]}>{children}</Text>;
}

export function Avatar({ id, name, size = 40 }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: avatarColor(id), alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: "#fff", fontWeight: "700", fontSize: size * 0.36 }}>{initials(name)}</Text>
    </View>
  );
}

export function Row({ label, value, valueStyle, last }) {
  return (
    <View style={[s.row, last && { borderBottomWidth: 0 }]}>
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={[s.rowValue, valueStyle]} numberOfLines={2}>{value ?? "—"}</Text>
    </View>
  );
}

export function Empty({ children }) {
  return <Text style={s.empty}>{children}</Text>;
}

export function Field({ label, ...props }) {
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <TextInput placeholderTextColor="#9AA4AD" style={[s.input, props.multiline && { minHeight: 80, textAlignVertical: "top", paddingTop: 10 }]} {...props} />
    </View>
  );
}

export function Stars({ value, onChange, size = 30 }) {
  return (
    <View style={{ flexDirection: "row", gap: 6 }}>
      {[1, 2, 3, 4, 5].map(n => (
        <TouchableOpacity key={n} onPress={() => onChange?.(n)} disabled={!onChange} accessibilityLabel={`${n}/5`}>
          <Text style={{ fontSize: size, color: n <= (value || 0) ? C.amber : "#D5DAE0" }}>★</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

export function LangSwitch({ dark, onChange }) {
  const { i18n } = useTranslation();
  return (
    <View style={{ flexDirection: "row", gap: 6 }}>
      {["fr", "en"].map(l => {
        const on = i18n.language === l;
        return (
          <TouchableOpacity key={l} onPress={() => { i18n.changeLanguage(l); onChange?.(l); }} accessibilityState={{ selected: on }}
            style={[s.lang, on && { backgroundColor: dark ? "#fff" : C.brand, borderColor: dark ? "#fff" : C.brand },
                    !on && { borderColor: dark ? "rgba(255,255,255,0.5)" : C.line }]}>
            <Text style={{ fontSize: 12, fontWeight: "700", color: on ? (dark ? C.brand : "#fff") : dark ? "#fff" : C.muted }}>{l.toUpperCase()}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export const s = StyleSheet.create({
  card: { backgroundColor: "#fff", borderRadius: 10, borderWidth: 1, borderColor: C.line, marginHorizontal: 12, marginTop: 12, overflow: "hidden" },
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#EBEEF0" },
  cardTitle: { fontSize: 13, fontWeight: "700", color: C.ink },
  btn: { height: 48, borderRadius: 8, borderWidth: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 14 },
  btnText: { fontSize: 15, fontWeight: "700" },
  badge: { alignSelf: "flex-start", fontSize: 11, fontWeight: "700", paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4, overflow: "hidden" },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#F0F2F4", gap: 12 },
  rowLabel: { fontSize: 13, color: C.muted },
  rowValue: { fontSize: 13, fontWeight: "600", color: C.ink, flexShrink: 1, textAlign: "right" },
  empty: { textAlign: "center", color: C.muted, paddingVertical: 24, paddingHorizontal: 16, fontSize: 13 },
  label: { fontSize: 12, fontWeight: "600", color: C.muted, marginBottom: 5 },
  input: { minHeight: 46, borderWidth: 1, borderColor: C.line, borderRadius: 8, paddingHorizontal: 12, fontSize: 15, color: C.ink, backgroundColor: "#fff" },
  lang: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 14, borderWidth: 1 },
});
