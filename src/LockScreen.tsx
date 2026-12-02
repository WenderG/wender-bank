import { Image, Pressable, StatusBar, Text, View } from "react-native";
import { palette, radius } from "./theme";

export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  return (
    <View style={{ flex: 1, backgroundColor: palette.navy900, alignItems: "center", justifyContent: "center", padding: 32 }}>
      <StatusBar barStyle="light-content" />
      <View style={{ width: 96, height: 96, borderRadius: 48, padding: 3, backgroundColor: "#C9A22E", marginBottom: 24 }}>
        <Image source={require("../assets/logo.png")} style={{ width: 90, height: 90, borderRadius: 45 }} />
      </View>
      <Text style={{ color: palette.gold, fontSize: 22, fontWeight: "900", letterSpacing: 2.4 }}>WENLUX</Text>
      <Text style={{ color: "#9FB3C8", fontSize: 12, marginTop: 6, letterSpacing: 3 }}>FINANCIAL</Text>
      <Text style={{ color: "#C5D1DE", fontSize: 14, marginTop: 36, marginBottom: 20, textAlign: "center" }}>
        App bloqueado. Confirme sua identidade para continuar.
      </Text>
      <Pressable
        onPress={onUnlock}
        accessibilityRole="button"
        accessibilityLabel="Desbloquear"
        style={({ pressed }) => ({
          backgroundColor: palette.mint,
          paddingVertical: 14,
          paddingHorizontal: 40,
          borderRadius: radius.md,
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <Text style={{ color: palette.navy900, fontWeight: "800", fontSize: 15 }}>Desbloquear</Text>
      </Pressable>
    </View>
  );
}
