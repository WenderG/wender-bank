import { Pressable, Text, TextInput, View } from "react-native";
import { Icon, type IconName } from "../icons";
import { alpha, radius, tabular, type Theme } from "../theme";
import { money, parseMoney } from "../format";
import type { FormKind } from "../types";
import { Card, Field, PrimaryButton, SectionTitle, Toggle, press } from "../ui";

type Props = {
  t: Theme;
  kind: FormKind;
  onKind: (k: FormKind) => void;
  title: string;
  onTitle: (v: string) => void;
  amount: string;
  onAmount: (v: string) => void;
  tag: string;
  onTag: (v: string) => void;
  parcels: string;
  onParcels: (v: string) => void;
  onSave: () => void;
  /** Quando definido, a tela edita um lançamento existente. */
  editing: boolean;
  onCancelEdit: () => void;
  tagSuggestions: string[];
  repeat: boolean;
  onRepeat: () => void;
  repeatDay: string;
  onRepeatDay: (v: string) => void;
};

export function AddScreen(p: Props) {
  const { t, kind } = p;
  const options: { key: FormKind; label: string; icon: IconName; color: string; cta: string }[] = [
    { key: "entry", label: "Entrada", icon: "arrowDownLeft", color: t.income, cta: "Salvar entrada" },
    { key: "expense", label: "Despesa", icon: "arrowUpRight", color: t.expense, cta: "Salvar despesa" },
    { key: "wallet_add", label: "Carteira +", icon: "plus", color: t.income, cta: "Adicionar à carteira" },
    { key: "wallet_remove", label: "Carteira −", icon: "minus", color: t.expense, cta: "Remover da carteira" },
  ];
  const active = options.find((o) => o.key === kind) ?? options[0];

  const value = parseMoney(p.amount);
  const n = Math.max(1, Math.floor(Number(p.parcels) || 1));
  const helper =
    kind === "expense" && n > 1 && Number.isFinite(value) && value > 0
      ? `${n}x de ${money(value / n)}`
      : undefined;

  return (
    <>
      <SectionTitle t={t} title={p.editing ? "Editar lançamento" : "Novo lançamento"} hint={p.editing ? "O tipo não pode ser alterado. Para mudar, exclua e lance de novo." : undefined} />
      <Card t={t}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>
          {options.map((o) => {
            const on = o.key === kind;
            return (
              <Pressable
                key={o.key}
                onPress={() => p.onKind(o.key)}
                disabled={p.editing && !on}
                accessibilityRole="button"
                accessibilityLabel={o.label}
                accessibilityState={{ selected: on }}
                style={({ pressed }) => [
                  {
                    width: "48.5%",
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    paddingVertical: 12,
                    borderRadius: radius.md - 2,
                    borderWidth: 1.5,
                    borderColor: on ? o.color : t.border,
                    backgroundColor: on ? alpha(o.color, t.dark ? 0.16 : 0.09) : t.cardAlt,
                    opacity: p.editing && !on ? 0.4 : 1,
                  },
                  press({ pressed }),
                ]}
              >
                <Icon name={o.icon} size={17} color={on ? o.color : t.muted} />
                <Text style={{ color: on ? o.color : t.muted, fontWeight: "800", fontSize: 13 }}>{o.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={{ color: t.muted, fontSize: 12, fontWeight: "700", marginBottom: 6 }}>Valor</Text>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: t.cardAlt,
            borderRadius: radius.md,
            borderWidth: 1.5,
            borderColor: t.border,
            paddingHorizontal: 16,
            marginBottom: helper ? 6 : 14,
          }}
        >
          <Text style={{ color: active.color, fontSize: 20, fontWeight: "800", marginRight: 8 }}>R$</Text>
          <TextInput
            value={p.amount}
            onChangeText={p.onAmount}
            placeholder="0,00"
            placeholderTextColor={t.muted}
            keyboardType="decimal-pad"
            cursorColor={t.accent}
            selectionColor={t.accent}
            style={[{ flex: 1, color: t.text, fontSize: 28, fontWeight: "800", paddingVertical: 12 }, tabular]}
          />
        </View>
        {helper ? <Text style={{ color: t.muted, fontSize: 12, marginBottom: 14 }}>{helper}</Text> : null}

        <Field t={t} label="Nome" value={p.title} onChange={p.onTitle} placeholder="Ex.: Salário" />
        {(kind === "entry" || kind === "expense") && (
          <Field t={t} label="Tag (categoria)" value={p.tag} onChange={p.onTag} placeholder="Ex.: Moradia" />
        )}
        {(kind === "entry" || kind === "expense") && p.tagSuggestions.length > 0 && (
          <View style={{ marginTop: -6, marginBottom: 14 }}>
            <Text style={{ color: t.muted, fontSize: 11, marginBottom: 6 }}>Já usadas:</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {p.tagSuggestions.map((tg) => {
                const on = tg.trim().toLowerCase() === p.tag.trim().toLowerCase();
                return (
                  <Pressable
                    key={tg}
                    onPress={() => p.onTag(tg)}
                    accessibilityRole="button"
                    accessibilityLabel={`Tag ${tg}`}
                    accessibilityState={{ selected: on }}
                    style={({ pressed }) => [
                      {
                        paddingHorizontal: 12,
                        paddingVertical: 6,
                        borderRadius: 999,
                        borderWidth: 1,
                        borderColor: on ? t.accent : t.border,
                        backgroundColor: on ? alpha(t.accent, 0.16) : t.cardAlt,
                      },
                      press({ pressed }),
                    ]}
                  >
                    <Text style={{ color: on ? t.income : t.muted, fontSize: 12, fontWeight: "700" }}>{tg}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
        {kind === "expense" && (
          <Field t={t} label="Parcelas" value={p.parcels} onChange={p.onParcels} placeholder="1" keyboard="number-pad" />
        )}
        {!p.editing && (kind === "entry" || (kind === "expense" && n <= 1)) && (
          <View style={{ marginBottom: 14, paddingTop: 4, paddingBottom: p.repeat ? 0 : 4 }}>
            <Toggle
              t={t}
              value={p.repeat}
              onChange={p.onRepeat}
              label="Repetir todo mês"
              hint="Este lançamento vale para o mês atual; a repetição começa no próximo mês."
            />
            {p.repeat && (
              <View style={{ marginTop: 14 }}>
                <Field t={t} label="Dia do mês (1 a 28)" value={p.repeatDay} onChange={p.onRepeatDay} placeholder="5" keyboard="number-pad" />
              </View>
            )}
          </View>
        )}
        <PrimaryButton t={t} label={p.editing ? "Salvar alterações" : active.cta} onPress={p.onSave} />
        {p.editing && (
          <Pressable
            onPress={p.onCancelEdit}
            accessibilityRole="button"
            accessibilityLabel="Cancelar edição"
            style={({ pressed }) => [{ alignItems: "center", paddingVertical: 14, marginTop: 4 }, press({ pressed })]}
          >
            <Text style={{ color: t.muted, fontWeight: "700", fontSize: 14 }}>Cancelar edição</Text>
          </Pressable>
        )}
      </Card>
    </>
  );
}
