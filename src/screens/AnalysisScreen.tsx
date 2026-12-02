import { Text, View } from "react-native";
import { BudgetCard } from "../BudgetCard";
import { ColumnChart, DonutChart, ProjectionChart, ResultLineChart } from "../charts";
import { money, monthLabel, shortMonth } from "../format";
import { tabular, type Theme } from "../theme";
import type { Projection } from "../projection";
import type { Budget, MonthPoint } from "../types";
import { Card, CardHeader, Empty, Pill, SectionTitle } from "../ui";

type Props = {
  t: Theme;
  currentMonth: string;
  history: MonthPoint[];
  projection: Projection;
  entradasMes: number;
  despesasMes: number;
  /** [tag, {in, out}] do mês atual */
  tagMap: [string, { in: number; out: number }][];
  budgets: Budget[];
  spentByTag: Record<string, number>;
  tagOptions: string[];
  onSaveBudget: (tag: string, amount: number) => void;
  onDeleteBudget: (b: Budget) => void;
};

export function AnalysisScreen({ t, currentMonth, history, projection, entradasMes, despesasMes, tagMap, budgets, spentByTag, tagOptions, onSaveBudget, onDeleteBudget }: Props) {
  const hasHistory = history.some((h) => h.entradas > 0 || h.despesas > 0);
  const inItems = tagMap.filter(([, v]) => v.in > 0).map(([label, v]) => ({ label, value: v.in }));
  const outItems = tagMap.filter(([, v]) => v.out > 0).map(([label, v]) => ({ label, value: v.out }));
  const result = entradasMes - despesasMes;

  return (
    <>
      <SectionTitle t={t} title={`Análise · ${monthLabel(currentMonth)}`} />

      <Card t={t}>
        <CardHeader t={t} title="Entradas x Despesas" subtitle="Comparativo por mês (até 6 meses)" />
        {hasHistory ? <ColumnChart t={t} data={history} /> : <Empty t={t} text="Sem movimentações para exibir." icon="barChart" />}
        <View style={{ height: 1, backgroundColor: t.border, marginVertical: 14 }} />
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={{ color: t.muted, fontSize: 13 }}>Resultado do mês</Text>
          <Pill t={t} text={money(result)} tone={result >= 0 ? "in" : "out"} />
        </View>
      </Card>

      <Card t={t}>
        <CardHeader t={t} title="Evolução do resultado" subtitle="Entradas menos despesas, mês a mês" />
        {hasHistory ? <ResultLineChart t={t} data={history} /> : <Empty t={t} text="Sem movimentações para exibir." icon="trendingUp" />}
        {history.length < 2 && hasHistory && (
          <Text style={{ color: t.muted, fontSize: 12, marginTop: 8, textAlign: "center" }}>
            A linha aparece conforme as faturas fecham (todo dia 1).
          </Text>
        )}
      </Card>

      <Card t={t}>
        <CardHeader t={t} title="Projeção de parcelas" subtitle="Quanto já está comprometido nos próximos meses" />
        {projection.months.length === 0 ? (
          <Empty t={t} text="Sem parcelas futuras. Despesas parceladas aparecem aqui." icon="calendar" />
        ) : (
          <>
            <ProjectionChart
              t={t}
              data={[
                { key: currentMonth, label: shortMonth(currentMonth), total: projection.currentTotal },
                ...projection.months.map((m) => ({ key: m.key, label: m.label, total: m.total })),
              ]}
            />
            <View style={{ height: 1, backgroundColor: t.border, marginVertical: 14 }} />
            {[
              [`Próxima fatura · ${monthLabel(projection.months[0].key)}`, money(projection.months[0].total)],
              ["Total a pagar nas faturas futuras", money(projection.futureTotal)],
              ["Última parcela", monthLabel(projection.lastMonth as string)],
            ].map(([label, value]) => (
              <View key={label} style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 8 }}>
                <Text style={{ color: t.muted, fontSize: 13, flex: 1, paddingRight: 10 }}>{label}</Text>
                <Text style={[{ color: t.text, fontWeight: "800", fontSize: 13 }, tabular]}>{value}</Text>
              </View>
            ))}
          </>
        )}
      </Card>

      <Card t={t}>
        <CardHeader t={t} title="Despesas por categoria" subtitle="Divisão do mês atual" />
        {outItems.length === 0 ? (
          <Empty t={t} text="Sem despesas neste mês." />
        ) : (
          <DonutChart t={t} items={outItems} palette={t.chartOut} />
        )}
      </Card>

      <BudgetCard
        t={t}
        budgets={budgets}
        spentByTag={spentByTag}
        tagOptions={tagOptions}
        onSave={onSaveBudget}
        onDelete={onDeleteBudget}
      />

      <Card t={t}>
        <CardHeader t={t} title="Entradas por categoria" subtitle="Divisão do mês atual" />
        {inItems.length === 0 ? (
          <Empty t={t} text="Sem entradas neste mês." />
        ) : (
          <DonutChart t={t} items={inItems} palette={t.chartIn} />
        )}
      </Card>
    </>
  );
}
