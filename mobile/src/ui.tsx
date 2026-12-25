import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNearer } from "./state/NearerProvider";
import { sideNames } from "./state/nearerStore";

export const color = {
  ground: "#F8F0E6", paper: "#FFFDF8", warm: "#FCEBCF", sage: "#E8EEE3",
  ink: "#281C18", muted: "#624C43", border: "#DAC9BA", brand: "#713626", onBrand: "#FFFFFF",
  danger: "#751F26", dangerBg: "#FFF0EE",
};
export const layout = StyleSheet.create({
  stack: { gap: 14 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  spread: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 },
});
const sizes = { eyebrow: 13, title: 34, heading: 22, body: 16, small: 14, button: 15 };

export function Words({ children, kind = "body", style, live, heading }: {
  children: ReactNode; kind?: keyof typeof sizes; style?: StyleProp<TextStyle>; live?: "polite" | "assertive"; heading?: boolean;
}) {
  const { state } = useNearer();
  const fontSize = sizes[kind] * (state.large ? 2 : 1);
  const bold = kind === "eyebrow" || kind === "heading" || kind === "title" || kind === "button";
  return <Text accessibilityRole={heading ? "header" : undefined} accessibilityLiveRegion={live}
    style={[{ fontSize, lineHeight: Math.ceil(fontSize * 1.27), fontWeight: bold ? "700" : "400",
      color: kind === "small" ? color.muted : color.ink }, style]}>{children}</Text>;
}

export function Action({ children, onPress, primary, selected, disabled, label }: {
  children: string; onPress: () => void; primary?: boolean; selected?: boolean; disabled?: boolean; label?: string;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{ disabled: !!disabled, ...(selected === undefined ? {} : { selected }) }}
    disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.action, (primary || selected) && styles.primary, pressed && styles.pressed, disabled && styles.disabled]}>
    <Words kind="button" style={(primary || selected) && !disabled ? { color: color.onBrand } : undefined}>{children}</Words>
  </Pressable>;
}

export function Card({ children, tone, style }: { children: ReactNode; tone?: "warm" | "sage" | "danger"; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, tone && { backgroundColor: tone === "danger" ? color.dangerBg : color[tone] }, style]}>{children}</View>;
}

export function Screen({ title, subtitle, children, page }: {
  title: string; subtitle: string; children: ReactNode; page: "window" | "onboarding" | "check";
}) {
  const { state, dispatch, t } = useNearer();
  const router = useRouter();
  return <SafeAreaView style={styles.screen}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
      <View style={styles.content}>
        <View style={layout.spread}>
          <View style={styles.brand}>
            <Words kind="eyebrow" style={styles.wordmark}>NEARER</Words>
            <Words kind="small">{sideNames[state.side]}</Words>
          </View>
          <View style={layout.row}>
            <Action onPress={() => dispatch({ type: "language" })}>{t("Hinglish", "English")}</Action>
            <Action selected={state.large} onPress={() => dispatch({ type: "large" })}>
              {state.large ? t("Standard type", "Saamaanya akshar") : t("Large type · 200%", "Bade akshar · 200%")}
            </Action>
          </View>
        </View>
        <View style={styles.intro}>
          <Words kind="eyebrow" style={styles.wordmark}>{t("TWO HOMES, ONE NEARER", "DO GHAR, EK NEARER")}</Words>
          <Words kind="title" heading>{title}</Words>
          <Words>{subtitle}</Words>
        </View>
        {children}
        <View style={[layout.row, styles.bottom]}>
          {page !== "window" && <Action onPress={() => router.replace("/")}>{t("Daily Window", "Aaj ki khidki")}</Action>}
          {page !== "onboarding" && <Action onPress={() => router.navigate("/onboarding")}>{t("Onboarding & Two Sides", "Shuruaat aur do parivaar")}</Action>}
        </View>
        <Words kind="small">{t("Phase 1 preview · Demo family", "Phase 1 preview · Demo parivaar")}</Words>
      </View>
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.ground },
  scroll: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 28 },
  content: { width: "100%", maxWidth: 680, alignSelf: "center", gap: 16 },
  brand: { flexShrink: 1, gap: 2 },
  wordmark: { color: color.brand, letterSpacing: 1.3 },
  intro: { borderTopWidth: 1, borderColor: color.border, paddingTop: 16, gap: 5 },
  card: { backgroundColor: color.paper, borderRadius: 20, borderColor: color.border, borderWidth: 1, padding: 16, gap: 8 },
  action: { minHeight: 48, maxWidth: "100%", flexShrink: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10,
    backgroundColor: color.paper, borderColor: color.border, borderWidth: 1, justifyContent: "center", alignItems: "center" },
  primary: { backgroundColor: color.brand, borderColor: color.brand },
  pressed: { opacity: 0.82 },
  disabled: { backgroundColor: "#EEE3D8", borderColor: color.border },
  bottom: { borderTopWidth: 1, borderColor: color.border, paddingTop: 16 },
});
