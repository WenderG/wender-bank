import { expenseSlice } from "./db";
import { addMonths, monthsBetween, shortMonth } from "./format";
import type { Expense } from "./types";

export type ProjectedItem = {
  title: string;
  tag: string;
  /** Número da parcela neste mês (1-based) e total de parcelas. */
  parcel: number;
  parcels: number;
  amount: number;
};

export type ProjectedMonth = {
  key: string;
  label: string;
  total: number;
  items: ProjectedItem[];
};

export type Projection = {
  /** Total de parcelas/despesas do mês atual (base do gráfico). */
  currentTotal: number;
  /** Meses futuros que ainda têm parcelas (a partir do mês seguinte). */
  months: ProjectedMonth[];
  /** Soma de todas as faturas futuras. */
  futureTotal: number;
  /** Mês da última parcela (null se não há parcelas futuras). */
  lastMonth: string | null;
};

/**
 * Projeta as próximas faturas só com o que já foi lançado (parcelas em aberto).
 * Não assume renda nem gastos novos.
 */
export function buildProjection(
  expenses: Expense[],
  currentMonth: string,
  maxMonthsAhead = 24
): Projection {
  let lastKey = currentMonth;
  for (const e of expenses) {
    const end = addMonths(e.start_month, Math.max(1, e.installments || 1) - 1);
    if (end > lastKey) lastKey = end;
  }
  const ahead = Math.min(monthsBetween(currentMonth, lastKey), maxMonthsAhead);

  const months: ProjectedMonth[] = [];
  for (let i = 1; i <= ahead; i++) {
    const key = addMonths(currentMonth, i);
    const items: ProjectedItem[] = [];
    for (const e of expenses) {
      const amount = expenseSlice(e, key);
      if (amount <= 0) continue;
      items.push({
        title: e.title,
        tag: e.tag,
        parcel: monthsBetween(e.start_month, key) + 1,
        parcels: Math.max(1, e.installments || 1),
        amount,
      });
    }
    if (items.length === 0) continue;
    items.sort((a, b) => b.amount - a.amount);
    months.push({
      key,
      label: shortMonth(key),
      total: items.reduce((s, x) => s + x.amount, 0),
      items,
    });
  }

  return {
    currentTotal: expenses.reduce((s, e) => s + expenseSlice(e, currentMonth), 0),
    months,
    futureTotal: months.reduce((s, m) => s + m.total, 0),
    lastMonth: months.length ? months[months.length - 1].key : null,
  };
}
