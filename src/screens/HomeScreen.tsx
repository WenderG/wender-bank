import { Pressable, Text, View } from "react-native";
import { BackupCard } from "../BackupCard";
import { SecurityCard } from "../SecurityCard";
import { Icon, type IconName } from "../icons";
import { money, monthLabel } from "../format";
import { alpha, cardShadow, radius, tabular, type Theme } from "../theme";
import { GradientCard, IconBubble, InfoBanner, Pill, SectionTitle, press } from "../ui";

export type QuickAction = "entry" | "expense" | "invoice" | "analysis";

type Props = {
  t: Theme;
  saldoAtual: number;
  carteira: number;
  despesasAbertas: number;
  entradasMes: number;
  despesasMes: number;
  /** Variação % vs. mês anterior (null = sem base de comparação). */
  deltaEntradas: number | null;
  deltaDespesas: number | null;
  prevLabel: string;
  nextInvoice: { key: string; total: number } | null;
  hidden: boolean;
  onToggleHidden: () => void;
  onQuick: (a: QuickAction) => void;
  onExport: () => void;
  onRestore: (text: string) => void;
  lockEnabled: boolean;
  onToggleLock: () => void;
};

const MASK = "R$ ••••••";

function Delta({ t, pct, prev, goodWhenUp }: { t: Theme; pct: number | null; prev: string; goodWhenUp: boolean }) {
  if (pct === null) return null;
  const rounded = Math.round(pct);
  if (rounded === 0) {
    return <Text style={{ color: t.muted, fontSize: 11, marginTop: 6 }}>igual a {prev}</Text>;
  }
  const good = rounded > 0 === goodWhenUp;
  return (
    <Text style={{ color: good ? t.income : t.expense, fontSize: 11, fontWeight: "700", marginTop: 6 }}>
      {rounded > 0 ? "+" : "−"}
      {Math.abs(rounded)}% vs {prev}
    </Text>
  );
}

export function HomeScreen(p: Props) {
  const { t, hidden } = p;
  const show = (n: number) => (hidden ? MASK : money(n));
  const negative = p.saldoAtual < 0;
  const quick: { key: QuickAction; label: string; icon: IconName; color: string }[] = [
    { key: "entry", label: "Entrada", icon: "arrowDownLeft", color: t.income },
    { key: "expense", label: "Despesa", icon: "arrowUpRight", color: t.expense },
    { key: "invoice", label: "Fatura", icon: "receipt", color: t.muted },
    { key: "analysis", label: "Análise", icon: "barChart", color: t.muted },
  ];

  return (
    <>
      <GradientCard>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={{ color: "#9FB3C8", fontSize: 11, letterSpacing: 1.4, fontWeight: "700" }}>SALDO ATUAL</Text>
          <Pressable
            onPress={p.onToggleHidden}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={hidden ? "Mostrar valores" : "Ocultar valores"}
            style={({ pressed }) => [{ padding: 2 }, press({ pressed })]}
          >
            <Icon name={hidden ? "eyeOff" : "eye"} size={20} color="#9FB3C8" />
          </Pressable>
        </View>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[{ color: negative && !hidden ? "#F58E8E" : "#FFFFFF", fontSize: 36, fontWeight: "800", marginTop: 8, letterSpacing: -0.5 }, tabular]}
        >
          {show(p.saldoAtual)}
        </Text>
        <Text style={{ color: "#8197AD", fontSize: 12, marginTop: 4 }}>carteira − despesas em aberto</Text>

        <View style={{ height: 1, backgroundColor: "rgba(255,255,255,0.12)", marginVertical: 18 }} />

        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: "rgba(45,212,168,0.16)", alignItems: "center", justifyContent: "center" }}>
              <Icon name="wallet" size={17} color="#2DD4A8" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: "#9FB3C8", fontSize: 10, letterSpacing: 1, fontWeight: "700" }}>CARTEIRA</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[{ color: "#FFF", fontSize: 15, fontWeight: "700", marginTop: 2 }, tabular]}>
                {show(p.carteira)}
              </Text>
            </View>
          </View>
          <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: "rgba(240,120,120,0.16)", alignItems: "center", justifyContent: "center" }}>
              <Icon name="card" size={17} color="#F07878" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: "#9FB3C8", fontSize: 10, letterSpacing: 1, fontWeight: "700" }}>EM ABERTO</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[{ color: "#F58E8E", fontSize: 15, fontWeight: "700", marginTop: 2 }, tabular]}>
                {show(p.despesasAbertas)}
              </Text>
            </View>
          </View>
        </View>
      </GradientCard>

      <View style={{ flexDirection: "row", gap: 10, marginBottom: 14 }}>
        {[
          { label: "Entradas do mês", value: p.entradasMes, tone: "in" as const, icon: "arrowDownLeft" as const, color: t.income, delta: p.deltaEntradas, goodUp: true },
          { label: "Despesas do mês", value: p.despesasMes, tone: "out" as const, icon: "arrowUpRight" as const, color: t.expense, delta: p.deltaDespesas, goodUp: false },
        ].map((s) => (
          <View
            key={s.label}
            style={[
              { flex: 1, backgroundColor: t.card, borderRadius: radius.lg, borderWidth: 1, borderColor: t.border, padding: 14 },
              cardShadow(t),
            ]}
          >
            <IconBubble t={t} name={s.icon} tone={s.tone} size={34} />
            <Text style={{ color: t.muted, fontSize: 12, marginTop: 12 }}>{s.label}</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[{ color: s.color, fontWeight: "800", fontSize: 17, marginTop: 3 }, tabular]}>
              {show(s.value)}
            </Text>
            {!hidden && <Delta t={t} pct={s.delta} prev={p.prevLabel} goodWhenUp={s.goodUp} />}
          </View>
        ))}
      </View>

      {p.nextInvoice && (
        <Pressable
          onPress={() => p.onQuick("invoice")}
          accessibilityRole="button"
          accessibilityLabel={`Próxima fatura, ${monthLabel(p.nextInvoice.key)}`}
          style={({ pressed }) => [
            {
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              backgroundColor: t.card,
              borderRadius: radius.lg,
              borderWidth: 1,
              borderColor: t.border,
              padding: 14,
              marginBottom: 14,
            },
            cardShadow(t),
            press({ pressed }),
          ]}
        >
          <IconBubble t={t} name="calendar" tone="warn" size={38} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.muted, fontSize: 12 }}>Próxima fatura</Text>
            <Text numberOfLines={1} style={{ color: t.text, fontWeight: "800", fontSize: 14, marginTop: 2 }}>
              {monthLabel(p.nextInvoice.key)}
            </Text>
          </View>
          {hidden ? (
            <Text style={{ color: t.expense, fontWeight: "800" }}>{MASK}</Text>
          ) : (
            <Pill t={t} text={money(p.nextInvoice.total)} tone="out" />
          )}
          <Icon name="chevronRight" size={18} color={t.muted} />
        </Pressable>
      )}

      <InfoBanner t={t} title="Como funciona a fatura">
        No dia 1 a fatura fecha: despesas saem da carteira, a sobra vai ao mês seguinte; se faltar, vira dívida.
        Histórico por 6 meses.
      </InfoBanner>

      <SectionTitle t={t} title="Atalhos" />
      <View style={{ flexDirection: "row", gap: 10 }}>
        {quick.map((q) => (
          <Pressable
            key={q.key}
            onPress={() => p.onQuick(q.key)}
            accessibilityRole="button"
            accessibilityLabel={q.label}
            style={({ pressed }) => [
              {
                flex: 1,
                backgroundColor: t.card,
                borderRadius: radius.md,
                paddingVertical: 14,
                alignItems: "center",
                gap: 8,
                borderWidth: 1,
                borderColor: t.border,
              },
              press({ pressed }),
            ]}
          >
            <View style={{ width: 38, height: 38, borderRadius: 14, backgroundColor: alpha(q.color, t.dark ? 0.16 : 0.1), alignItems: "center", justifyContent: "center" }}>
              <Icon name={q.icon} size={19} color={q.color} />
            </View>
            <Text style={{ color: t.text, fontWeight: "700", fontSize: 12 }}>{q.label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={{ height: 20 }} />
      <SecurityCard t={t} enabled={p.lockEnabled} onToggle={p.onToggleLock} />
      <BackupCard t={t} onExport={p.onExport} onRestore={p.onRestore} />
    </>
  );
}
