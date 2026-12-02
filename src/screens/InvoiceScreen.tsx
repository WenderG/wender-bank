import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Icon } from "../icons";
import { money, monthLabel, monthsBetween } from "../format";
import { radius, tabular, type Theme } from "../theme";
import type { ProjectedMonth } from "../projection";
import type { ClosedInvoice, Entry, Expense, InvoiceDoc, Recurring, WalletAdj } from "../types";
import { Card, Empty, IconBubble, InfoBanner, Pill, SectionTitle, TxRow, press } from "../ui";

export type DeleteTarget = { table: "entries" | "wallet" | "expenses"; id: number; title: string };

type Props = {
  t: Theme;
  currentMonth: string;
  saldoAtual: number;
  entradasMes: number;
  despesasMes: number;
  entries: Entry[];
  wallet: WalletAdj[];
  /** Despesas que têm parcela no mês atual, com o valor da parcela. */
  monthExpenses: { expense: Expense; value: number }[];
  closedInvoices: ClosedInvoice[];
  /** Faturas futuras (só parcelas já lançadas). */
  projection: ProjectedMonth[];
  viewDoc: InvoiceDoc | null;
  onOpenDoc: (d: InvoiceDoc) => void;
  onCloseDoc: () => void;
  onDelete: (target: DeleteTarget) => void;
  onEdit: (target: DeleteTarget) => void;
  recurring: Recurring[];
  onRecurringMenu: (r: Recurring) => void;
};

function Metric({ t, label, value, color }: { t: Theme; label: string; value: number; color: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ color: t.muted, fontSize: 11, fontWeight: "700", letterSpacing: 0.4 }}>{label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[{ color, fontWeight: "800", fontSize: 15, marginTop: 4 }, tabular]}>
        {money(value)}
      </Text>
    </View>
  );
}

export function InvoiceScreen(p: Props) {
  const { t, currentMonth } = p;
  const [openMonth, setOpenMonth] = useState<string | null>(null);
  const monthEntries = p.entries.filter((e) => e.month_key === currentMonth);
  const walletAdds = p.wallet.filter((w) => w.month_key === currentMonth && w.kind === "add");
  const walletRemoves = p.wallet.filter((w) => w.month_key === currentMonth && w.kind === "remove");

  if (p.viewDoc) {
    const d = p.viewDoc;
    const st = d.settlement;
    return (
      <>
        <Pressable
          onPress={p.onCloseDoc}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
          style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 12, alignSelf: "flex-start" }, press({ pressed })]}
        >
          <Icon name="chevronLeft" size={20} color={t.income} />
          <Text style={{ color: t.income, fontWeight: "800", fontSize: 14 }}>Voltar</Text>
        </Pressable>

        <SectionTitle t={t} title={`Fatura fechada · ${monthLabel(d.month_key)}`} />
        <Card t={t}>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Metric t={t} label="ENTRADAS" value={d.entradas} color={t.income} />
            <Metric t={t} label="DESPESAS" value={d.despesas} color={t.expense} />
          </View>
          <View style={{ height: 1, backgroundColor: t.border, marginVertical: 14 }} />
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ color: t.muted, fontSize: 13 }}>Resultado</Text>
            <Pill t={t} text={money(d.resultado)} tone={d.resultado >= 0 ? "in" : "out"} />
          </View>
          {st && (
            <>
              <View style={{ height: 1, backgroundColor: t.border, marginVertical: 14 }} />
              <Text style={{ color: t.muted, fontSize: 11, fontWeight: "700", letterSpacing: 0.4, marginBottom: 10 }}>
                ACERTO NA VIRADA
              </Text>
              {[
                ["Pago da carteira", st.pago_da_carteira || 0, t.text],
                ["Dívida gerada", st.divida_gerada || 0, t.expense],
                ["Carteira após acerto", st.carteira_depois || 0, t.text],
              ].map(([label, value, color]) => (
                <View key={label as string} style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 6 }}>
                  <Text style={{ color: t.muted, fontSize: 13 }}>{label as string}</Text>
                  <Text style={[{ color: color as string, fontWeight: "700", fontSize: 13 }, tabular]}>{money(value as number)}</Text>
                </View>
              ))}
            </>
          )}
        </Card>

        <SectionTitle t={t} title="Itens" />
        {d.items.length === 0 ? (
          <Empty t={t} text="Nenhum item nesta fatura." />
        ) : (
          d.items.map((it, i) => (
            <TxRow key={i} t={t} title={it.title} meta={it.tag} value={money(it.amount)} kind={it.kind} />
          ))
        )}
      </>
    );
  }

  return (
    <>
      <InfoBanner t={t} title="Retenção de 6 meses">
        Todo dia 1 a fatura do mês anterior fecha e vira documento. As despesas do mês são descontadas da carteira; a
        sobra passa para o mês seguinte. Se não cobrir, é gerada uma dívida com o valor que faltou. Dados com mais de 6
        meses são apagados automaticamente.
      </InfoBanner>

      <SectionTitle t={t} title={`Fatura atual · ${monthLabel(currentMonth)}`} />
      <Card t={t}>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Metric t={t} label="ENTRADAS" value={p.entradasMes} color={t.income} />
          <Metric t={t} label="DESPESAS" value={p.despesasMes} color={t.expense} />
        </View>
        <View style={{ height: 1, backgroundColor: t.border, marginVertical: 14 }} />
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={{ color: t.muted, fontSize: 13 }}>Saldo atual</Text>
          <Pill t={t} text={money(p.saldoAtual)} tone={p.saldoAtual < 0 ? "out" : "in"} />
        </View>
        <Text style={{ color: t.muted, fontSize: 12, marginTop: 12 }}>Fecha automaticamente no dia 1 do próximo mês.</Text>
      </Card>

      <SectionTitle t={t} title="Entradas" hint="Toque num item para editar · segure para excluir." />
      {monthEntries.length === 0 && walletAdds.length === 0 ? (
        <Empty t={t} text="Nenhuma entrada neste mês." />
      ) : (
        <>
          {monthEntries.map((e) => (
            <TxRow key={"e-" + e.id} t={t} title={e.title} meta={e.tag} value={money(e.amount)} kind="in"
              onPress={() => p.onEdit({ table: "entries", id: e.id, title: e.title })}
              onLongPress={() => p.onDelete({ table: "entries", id: e.id, title: e.title })} />
          ))}
          {walletAdds.map((w) => (
            <TxRow key={"w-" + w.id} t={t} title={w.title} meta="Carteira +" value={money(w.amount)} kind="in"
              onPress={() => p.onEdit({ table: "wallet", id: w.id, title: w.title })}
              onLongPress={() => p.onDelete({ table: "wallet", id: w.id, title: w.title })} />
          ))}
        </>
      )}

      <SectionTitle t={t} title="Despesas" />
      {p.monthExpenses.length === 0 ? (
        <Empty t={t} text="Nenhuma despesa neste mês." />
      ) : (
        p.monthExpenses.map(({ expense: e, value }) => {
          const parcels = Math.max(1, e.installments || 1);
          const idx = monthsBetween(e.start_month, currentMonth) + 1;
          const meta = parcels > 1 ? `${e.tag} · ${idx}/${parcels}x de ${money(e.amount / parcels)}` : e.tag;
          return (
            <TxRow key={"x-" + e.id} t={t} title={e.title} meta={meta} value={money(value)} kind="out"
              onPress={() => p.onEdit({ table: "expenses", id: e.id, title: e.title })}
              onLongPress={() => p.onDelete({ table: "expenses", id: e.id, title: e.title })} />
          );
        })
      )}

      {walletRemoves.length > 0 && (
        <>
          <SectionTitle t={t} title="Saídas da carteira" />
          {walletRemoves.map((w) => (
            <TxRow key={"wr-" + w.id} t={t} title={w.title} meta="Carteira −" value={money(w.amount)} kind="out"
              onPress={() => p.onEdit({ table: "wallet", id: w.id, title: w.title })}
              onLongPress={() => p.onDelete({ table: "wallet", id: w.id, title: w.title })} />
          ))}
        </>
      )}

      <SectionTitle t={t} title="Próximas faturas" hint="Parcelas já lançadas que vencem nos próximos meses." />
      {p.projection.length === 0 ? (
        <Empty t={t} text="Nenhuma parcela futura. Despesas parceladas aparecem aqui." icon="calendar" />
      ) : (
        p.projection.map((m) => {
          const open = openMonth === m.key;
          return (
            <View
              key={m.key}
              style={{
                backgroundColor: t.card,
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: open ? t.expense : t.border,
                marginBottom: 8,
                overflow: "hidden",
              }}
            >
              <Pressable
                onPress={() => setOpenMonth(open ? null : m.key)}
                accessibilityRole="button"
                accessibilityLabel={`Parcelas de ${monthLabel(m.key)}`}
                accessibilityState={{ expanded: open }}
                style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: 10, padding: 14 }, press({ pressed })]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: t.text, fontWeight: "800", fontSize: 14 }}>{monthLabel(m.key)}</Text>
                  <Text style={{ color: t.muted, fontSize: 12, marginTop: 3 }}>
                    {m.items.length} {m.items.length === 1 ? "lançamento" : "lançamentos"}
                  </Text>
                </View>
                <Pill t={t} text={money(m.total)} tone="out" />
                <Icon name={open ? "chevronDown" : "chevronRight"} size={18} color={t.muted} />
              </Pressable>
              {open && (
                <View style={{ paddingHorizontal: 14, paddingBottom: 10, borderTopWidth: 1, borderColor: t.border }}>
                  {m.items.map((it, i) => (
                    <View
                      key={`${it.title}-${i}`}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        paddingVertical: 10,
                        gap: 10,
                        borderTopWidth: i === 0 ? 0 : 1,
                        borderColor: t.border,
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={{ color: t.text, fontWeight: "700", fontSize: 13 }}>{it.title}</Text>
                        <Text numberOfLines={1} style={{ color: t.muted, fontSize: 12, marginTop: 2 }}>
                          {it.tag} · parcela {it.parcel}/{it.parcels}
                        </Text>
                      </View>
                      <Text style={[{ color: t.expense, fontWeight: "800", fontSize: 13 }, tabular]}>{money(it.amount)}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          );
        })
      )}

      <SectionTitle t={t} title="Lançamentos recorrentes" hint="Gerados automaticamente todo mês. Toque para pausar ou excluir." />
      {p.recurring.length === 0 ? (
        <Empty t={t} text='Nenhum recorrente. Ao lançar uma entrada ou despesa, ative "Repetir todo mês".' icon="calendar" />
      ) : (
        p.recurring.map((r) => (
          <Pressable
            key={r.id}
            onPress={() => p.onRecurringMenu(r)}
            accessibilityRole="button"
            accessibilityLabel={`Recorrente ${r.title}`}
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
                opacity: r.active ? 1 : 0.55,
              },
              press({ pressed }),
            ]}
          >
            <IconBubble t={t} name="calendar" tone={r.kind === "entry" ? "in" : "out"} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ color: t.text, fontWeight: "700", fontSize: 14 }}>{r.title}</Text>
              <Text numberOfLines={1} style={{ color: t.muted, fontSize: 12, marginTop: 2 }}>
                Todo dia {r.day} · {r.tag}{r.active ? "" : " · Pausado"}
              </Text>
            </View>
            <Text style={[{ color: r.kind === "entry" ? t.income : t.expense, fontWeight: "800", fontSize: 14 }, tabular]}>
              {r.kind === "entry" ? "+" : "−"} {money(r.amount)}
            </Text>
          </Pressable>
        ))
      )}

      <SectionTitle t={t} title="Faturas fechadas" />
      {p.closedInvoices.length === 0 ? (
        <Empty t={t} text="Nenhuma fatura fechada ainda." icon="receipt" />
      ) : (
        p.closedInvoices.map((ci) => {
          let doc: InvoiceDoc | null = null;
          try {
            doc = JSON.parse(ci.payload);
          } catch {
            doc = null;
          }
          const d = doc;
          return (
            <Pressable
              key={ci.id}
              onPress={() => d && p.onOpenDoc(d)}
              accessibilityRole="button"
              accessibilityLabel={`Fatura de ${monthLabel(ci.month_key)}`}
              style={({ pressed }) => [
                {
                  backgroundColor: t.card,
                  borderRadius: radius.md,
                  padding: 14,
                  marginBottom: 8,
                  borderWidth: 1,
                  borderColor: t.border,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                },
                press({ pressed }),
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.text, fontWeight: "800", fontSize: 14 }}>{monthLabel(ci.month_key)}</Text>
                {d && (
                  <Text numberOfLines={1} style={[{ color: t.muted, fontSize: 12, marginTop: 3 }, tabular]}>
                    Entradas {money(d.entradas)} · Despesas {money(d.despesas)}
                  </Text>
                )}
              </View>
              {d ? <Pill t={t} text={money(d.resultado)} tone={d.resultado >= 0 ? "in" : "out"} /> : <Text style={{ color: t.muted }}>—</Text>}
              <Icon name="chevronRight" size={18} color={t.muted} />
            </Pressable>
          );
        })
      )}
    </>
  );
}
