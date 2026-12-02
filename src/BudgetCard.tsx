import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { money, parseMoney } from "./format";
import { alpha, radius, tabular, type Theme } from "./theme";
import type { Budget } from "./types";
import { Card, CardHeader, Empty, Field, PrimaryButton, press } from "./ui";

type Props = {
  t: Theme;
  budgets: Budget[];
  /** Gasto do mês por tag (chave em minúsculas). */
  spentByTag: Record<string, number>;
  tagOptions: string[];
  onSave: (tag: string, amount: number) => void;
  onDelete: (b: Budget) => void;
};

const AMBER = "#F2B94B";

export function BudgetCard({ t, budgets, spentByTag, tagOptions, onSave, onDelete }: Props) {
  const [open, setOpen] = useState(false);
  const [tag, setTag] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");

  const rows = budgets
    .map((b) => {
      const spent = spentByTag[b.tag.trim().toLowerCase()] || 0;
      return { b, spent, ratio: b.amount > 0 ? spent / b.amount : 0 };
    })
    .sort((a, c) => c.ratio - a.ratio);
  const over = rows.filter((r) => r.ratio > 1).length;

  const edit = (b: Budget) => {
    setTag(b.tag);
    setAmount(b.amount.toFixed(2).replace(".", ","));
    setError("");
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    setTag("");
    setAmount("");
    setError("");
  };
  const submit = () => {
    const value = parseMoney(amount);
    if (!tag.trim()) return setError("Informe a categoria (tag).");
    if (!Number.isFinite(value) || value <= 0) return setError("Informe um limite maior que zero.");
    onSave(tag.trim(), value);
    close();
  };

  return (
    <Card t={t}>
      <CardHeader
        t={t}
        title="Orçamento por categoria"
        subtitle={over > 0 ? `${over} ${over === 1 ? "categoria acima" : "categorias acima"} do limite este mês` : "Limite mensal por tag de despesa"}
      />

      {rows.length === 0 && !open && (
        <Empty t={t} text="Nenhum orçamento. Defina um limite para acompanhar seus gastos por categoria." icon="barChart" />
      )}

      {rows.map(({ b, spent, ratio }) => {
        const color = ratio > 1 ? t.chartOut[0] : ratio >= 0.8 ? AMBER : t.chartIn[0];
        const ink = ratio > 1 ? t.expense : ratio >= 0.8 ? t.warnInk : t.income;
        return (
          <Pressable
            key={b.id}
            onPress={() => edit(b)}
            onLongPress={() => onDelete(b)}
            delayLongPress={350}
            accessibilityRole="button"
            accessibilityLabel={`Orçamento ${b.tag}, ${Math.round(ratio * 100)}% usado`}
            accessibilityHint="Toque para editar. Pressione e segure para excluir"
            style={({ pressed }) => [{ marginBottom: 16 }, press({ pressed })]}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginBottom: 7 }}>
              <Text numberOfLines={1} style={{ color: t.text, fontWeight: "800", fontSize: 14, flex: 1, paddingRight: 8 }}>{b.tag}</Text>
              <Text style={[{ color: ink, fontWeight: "800", fontSize: 13 }, tabular]}>{Math.round(ratio * 100)}%</Text>
            </View>
            <View style={{ height: 10, borderRadius: 5, backgroundColor: t.cardAlt, borderWidth: 1, borderColor: t.border, overflow: "hidden" }}>
              <View style={{ width: `${Math.min(100, ratio * 100)}%`, height: "100%", backgroundColor: color, borderRadius: 5 }} />
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 6 }}>
              <Text style={[{ color: t.muted, fontSize: 12 }, tabular]}>
                {money(spent)} de {money(b.amount)}
              </Text>
              <Text style={[{ color: ink, fontSize: 12, fontWeight: "700" }, tabular]}>
                {ratio > 1 ? `Estourou ${money(spent - b.amount)}` : `Restam ${money(b.amount - spent)}`}
              </Text>
            </View>
          </Pressable>
        );
      })}

      {open ? (
        <View style={{ borderTopWidth: rows.length ? 1 : 0, borderColor: t.border, paddingTop: rows.length ? 16 : 0 }}>
          <Field t={t} label="Categoria (tag)" value={tag} onChange={setTag} placeholder="Ex.: Alimentação" />
          {tagOptions.length > 0 && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: -6, marginBottom: 14 }}>
              {tagOptions.map((tg) => {
                const on = tg.trim().toLowerCase() === tag.trim().toLowerCase();
                return (
                  <Pressable
                    key={tg}
                    onPress={() => setTag(tg)}
                    accessibilityRole="button"
                    accessibilityLabel={`Categoria ${tg}`}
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
          )}
          <Field t={t} label="Limite mensal (R$)" value={amount} onChange={setAmount} placeholder="0,00" keyboard="decimal-pad" />
          {error ? <Text style={{ color: t.expense, fontSize: 12, marginBottom: 10, marginTop: -6 }}>{error}</Text> : null}
          <PrimaryButton t={t} label="Salvar orçamento" onPress={submit} />
          <Pressable
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel="Cancelar orçamento"
            style={({ pressed }) => [{ alignItems: "center", paddingVertical: 12 }, press({ pressed })]}
          >
            <Text style={{ color: t.muted, fontWeight: "700", fontSize: 14 }}>Cancelar</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Definir orçamento"
          style={({ pressed }) => [
            {
              alignItems: "center",
              paddingVertical: 12,
              borderRadius: radius.md - 2,
              borderWidth: 1.5,
              borderColor: t.border,
              backgroundColor: t.cardAlt,
            },
            press({ pressed }),
          ]}
        >
          <Text style={{ color: t.text, fontWeight: "800", fontSize: 13 }}>+ Definir orçamento</Text>
        </Pressable>
      )}
    </Card>
  );
}
