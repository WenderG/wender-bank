import { Text } from "react-native";
import type { Theme } from "./theme";
import { Card, Toggle } from "./ui";

export function SecurityCard({ t, enabled, onToggle }: { t: Theme; enabled: boolean; onToggle: () => void }) {
  return (
    <Card t={t}>
      <Text style={{ color: t.text, fontSize: 15, fontWeight: "800", marginBottom: 12 }}>Segurança</Text>
      <Toggle
        t={t}
        value={enabled}
        onChange={onToggle}
        label="Bloquear o app"
        hint="Pede biometria ou a senha do aparelho ao abrir e ao voltar após 30 segundos."
      />
    </Card>
  );
}
