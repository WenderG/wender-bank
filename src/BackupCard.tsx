import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { radius, type Theme } from "./theme";
import { Card, press } from "./ui";

export function BackupCard({
  t,
  onExport,
  onRestore,
}: {
  t: Theme;
  onExport: () => void;
  onRestore: (text: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");

  const btn = (label: string, onPress: () => void, primary?: boolean) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        {
          flex: 1,
          paddingVertical: 12,
          alignItems: "center",
          borderRadius: radius.md - 2,
          backgroundColor: primary ? t.accent : t.cardAlt,
          borderWidth: 1,
          borderColor: primary ? t.accent : t.border,
        },
        press({ pressed }),
      ]}
    >
      <Text style={{ color: primary ? t.onAccent : t.text, fontWeight: "800", fontSize: 13 }}>{label}</Text>
    </Pressable>
  );

  return (
    <Card t={t}>
      <Text style={{ color: t.text, fontSize: 15, fontWeight: "800" }}>Backup dos dados</Text>
      <Text style={{ color: t.muted, fontSize: 12, marginTop: 3, marginBottom: 14, lineHeight: 18 }}>
        Seus dados ficam só neste aparelho. Gere um backup e envie para você mesmo (WhatsApp, e-mail, notas) para não perdê-los.
      </Text>
      <View style={{ flexDirection: "row", gap: 10 }}>
        {btn("Gerar backup", onExport, true)}
        {btn(open ? "Fechar" : "Restaurar", () => setOpen(!open))}
      </View>
      {open && (
        <View style={{ marginTop: 14 }}>
          <Text style={{ color: t.muted, fontSize: 12, marginBottom: 6 }}>Cole aqui o texto do backup:</Text>
          <TextInput
            value={text}
            onChangeText={setText}
            multiline
            placeholder='{"app":"wenlux-financial",...}'
            placeholderTextColor={t.muted}
            autoCorrect={false}
            autoCapitalize="none"
            style={{
              minHeight: 90,
              maxHeight: 160,
              textAlignVertical: "top",
              backgroundColor: t.cardAlt,
              borderWidth: 1.5,
              borderColor: t.border,
              borderRadius: radius.sm + 2,
              padding: 12,
              color: t.text,
              fontSize: 12,
            }}
          />
          <View style={{ height: 10 }} />
          {btn("Restaurar este backup", () => onRestore(text), true)}
        </View>
      )}
    </Card>
  );
}
