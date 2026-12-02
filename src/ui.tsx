import React, { useState } from "react";
import { Pressable, Text, TextInput, View, type KeyboardTypeOptions, type ViewStyle } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Icon, type IconName } from "./icons";
import { alpha, cardShadow, palette, radius, tabular, type Theme } from "./theme";

type Tone = "in" | "out" | "brand" | "neutral" | "warn";

export const toneColor = (t: Theme, tone: Tone) =>
  tone === "in" ? t.income : tone === "out" ? t.expense : tone === "warn" ? t.warnInk : tone === "brand" ? t.income : t.muted;

/** Efeito de toque padrão: leve transparência ao pressionar. */
export const press = ({ pressed }: { pressed: boolean }) => ({ opacity: pressed ? 0.82 : 1 });

export function Card({ t, children, style }: { t: Theme; children: React.ReactNode; style?: ViewStyle }) {
  return (
    <View
      style={[
        {
          backgroundColor: t.card,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: t.border,
          padding: 16,
          marginBottom: 14,
        },
        cardShadow(t),
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function SectionTitle({ t, title, hint }: { t: Theme; title: string; hint?: string }) {
  return (
    <View style={{ marginTop: 6, marginBottom: 10 }}>
      <Text style={{ color: t.text, fontSize: 17, fontWeight: "800", letterSpacing: -0.2 }}>{title}</Text>
      {hint ? <Text style={{ color: t.muted, fontSize: 12, marginTop: 3 }}>{hint}</Text> : null}
    </View>
  );
}

/** Título + subtítulo dentro de um card (usado nos gráficos). */
export function CardHeader({ t, title, subtitle }: { t: Theme; title: string; subtitle?: string }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ color: t.text, fontSize: 15, fontWeight: "800" }}>{title}</Text>
      {subtitle ? <Text style={{ color: t.muted, fontSize: 12, marginTop: 3 }}>{subtitle}</Text> : null}
    </View>
  );
}

export function IconBubble({
  t,
  name,
  tone,
  size = 38,
}: {
  t: Theme;
  name: IconName;
  tone: Tone;
  size?: number;
}) {
  const c = toneColor(t, tone);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2.4,
        backgroundColor: alpha(c, t.dark ? 0.16 : 0.1),
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon name={name} size={Math.round(size * 0.5)} color={c} />
    </View>
  );
}

export function Pill({ t, text, tone }: { t: Theme; text: string; tone: Tone }) {
  const c = toneColor(t, tone);
  return (
    <View
      style={{
        backgroundColor: alpha(c, t.dark ? 0.16 : 0.1),
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 4,
        alignSelf: "flex-start",
      }}
    >
      <Text style={[{ color: c, fontSize: 12, fontWeight: "800" }, tabular]}>{text}</Text>
    </View>
  );
}

export function Empty({ t, text, icon = "info" }: { t: Theme; text: string; icon?: IconName }) {
  return (
    <View
      style={{
        backgroundColor: t.card,
        paddingVertical: 20,
        paddingHorizontal: 16,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: t.border,
        borderStyle: "dashed",
        alignItems: "center",
        marginBottom: 12,
      }}
    >
      <Icon name={icon} size={20} color={t.muted} />
      <Text style={{ color: t.muted, textAlign: "center", fontSize: 13, marginTop: 8 }}>{text}</Text>
    </View>
  );
}

export function InfoBanner({
  t,
  title,
  children,
}: {
  t: Theme;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        backgroundColor: t.warnBg,
        borderColor: alpha(palette.gold, 0.55),
        borderWidth: 1,
        borderRadius: radius.md,
        padding: 14,
        marginBottom: 14,
        gap: 12,
      }}
    >
      <View style={{ paddingTop: 1 }}>
        <Icon name="info" size={18} color={t.warnInk} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.warnInk, fontWeight: "800", fontSize: 13, marginBottom: 3 }}>{title}</Text>
        <Text style={{ color: t.muted, fontSize: 12, lineHeight: 18 }}>{children}</Text>
      </View>
    </View>
  );
}

/** Linha de lançamento (entrada/despesa) com ícone, título, meta e valor. */
export function TxRow({
  t,
  title,
  meta,
  value,
  kind,
  onPress,
  onLongPress,
}: {
  t: Theme;
  title: string;
  meta: string;
  value: string;
  kind: "in" | "out";
  onPress?: () => void;
  onLongPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      accessibilityLabel={onPress ? `Editar ${title}` : undefined}
      accessibilityHint={onLongPress ? "Toque para editar. Pressione e segure para excluir" : undefined}
      style={({ pressed }) => [
        {
          backgroundColor: t.card,
          borderRadius: radius.md,
          padding: 12,
          marginBottom: 8,
          borderWidth: 1,
          borderColor: t.border,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
        },
        press({ pressed }),
      ]}
    >
      <IconBubble t={t} name={kind === "in" ? "arrowDownLeft" : "arrowUpRight"} tone={kind} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ color: t.text, fontWeight: "700", fontSize: 14 }}>
          {title}
        </Text>
        <Text numberOfLines={1} style={{ color: t.muted, fontSize: 12, marginTop: 2 }}>
          {meta}
        </Text>
      </View>
      <Text style={[{ color: kind === "in" ? t.income : t.expense, fontWeight: "800", fontSize: 14 }, tabular]}>
        {kind === "in" ? "+" : "−"} {value}
      </Text>
    </Pressable>
  );
}

export function Field({
  t,
  label,
  value,
  onChange,
  placeholder,
  keyboard,
  helper,
}: {
  t: Theme;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  keyboard?: KeyboardTypeOptions;
  helper?: string;
}) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ color: t.muted, fontSize: 12, fontWeight: "700", marginBottom: 6 }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={t.muted}
        keyboardType={keyboard || "default"}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        cursorColor={t.accent}
        selectionColor={t.accent}
        style={{
          backgroundColor: t.cardAlt,
          borderWidth: 1.5,
          borderColor: focus ? t.accent : t.border,
          borderRadius: radius.sm + 2,
          paddingHorizontal: 14,
          paddingVertical: 12,
          color: t.text,
          fontSize: 15,
        }}
      />
      {helper ? <Text style={{ color: t.muted, fontSize: 12, marginTop: 6 }}>{helper}</Text> : null}
    </View>
  );
}

export function PrimaryButton({ t, label, onPress }: { t: Theme; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        {
          backgroundColor: t.accent,
          paddingVertical: 15,
          alignItems: "center",
          borderRadius: radius.md,
          marginTop: 4,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
        press({ pressed }),
      ]}
    >
      <Text style={{ color: t.onAccent, fontWeight: "800", fontSize: 15, letterSpacing: 0.2 }}>{label}</Text>
    </Pressable>
  );
}

/** Card de destaque com degradê (SVG) — usado no saldo da tela inicial. */
export function GradientCard({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return (
    <View
      style={[
        {
          borderRadius: radius.xl,
          overflow: "hidden",
          marginBottom: 14,
          borderWidth: 1,
          borderColor: "#1F3A5C",
        },
        style,
      ]}
    >
      <Svg width="100%" height="100%" style={{ position: "absolute", left: 0, top: 0 }} preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="heroBg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#14335A" />
            <Stop offset="1" stopColor="#0A1628" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#heroBg)" />
        <Circle cx="92%" cy="8%" r="90" fill={palette.mint} opacity={0.08} />
        <Circle cx="100%" cy="30%" r="46" fill={palette.gold} opacity={0.07} />
      </Svg>
      <View style={{ padding: 22 }}>{children}</View>
    </View>
  );
}

/** Interruptor (liga/desliga) com título e dica. */
export function Toggle({
  t,
  value,
  onChange,
  label,
  hint,
}: {
  t: Theme;
  value: boolean;
  onChange: () => void;
  label: string;
  hint?: string;
}) {
  return (
    <Pressable
      onPress={onChange}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: 14 }, press({ pressed })]}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.text, fontWeight: "700", fontSize: 14 }}>{label}</Text>
        {hint ? <Text style={{ color: t.muted, fontSize: 12, marginTop: 3, lineHeight: 17 }}>{hint}</Text> : null}
      </View>
      <View
        style={{
          width: 48,
          height: 28,
          borderRadius: 14,
          backgroundColor: value ? t.accent : t.border,
          justifyContent: "center",
        }}
      >
        <View
          style={{
            width: 22,
            height: 22,
            borderRadius: 11,
            backgroundColor: "#FFFFFF",
            marginLeft: value ? 23 : 3,
            shadowColor: "#000",
            shadowOpacity: 0.2,
            shadowRadius: 2,
            shadowOffset: { width: 0, height: 1 },
            elevation: 2,
          }}
        />
      </View>
    </Pressable>
  );
}
