export type Entry = {
  id: number;
  title: string;
  amount: number;
  tag: string;
  month_key: string;
  created_at: string;
};

export type Expense = {
  id: number;
  title: string;
  amount: number;
  tag: string;
  installments: number;
  start_month: string;
  created_at: string;
};

export type WalletAdj = {
  id: number;
  title: string;
  amount: number;
  kind: "add" | "remove";
  month_key: string;
  created_at: string;
};

export type ClosedInvoice = {
  id: number;
  month_key: string;
  payload: string;
  created_at: string;
};

export type InvoiceSettlement = {
  despesas_mes: number;
  pago_da_carteira: number;
  divida_gerada: number;
  carteira_antes: number;
  carteira_depois: number;
};

export type InvoiceDoc = {
  month_key: string;
  entradas: number;
  despesas: number;
  resultado: number;
  items: { title: string; tag: string; amount: number; kind: "in" | "out" }[];
  /** Presente apenas em faturas fechadas pelo acerto da virada do mês. */
  settlement?: InvoiceSettlement;
};

export type Tab = "home" | "invoice" | "add" | "analysis";

export type FormKind = "entry" | "expense" | "wallet_add" | "wallet_remove";

/** Um mês no histórico usado pelos gráficos. */
export type MonthPoint = {
  key: string;
  label: string;
  entradas: number;
  despesas: number;
};

export type Budget = {
  id: number;
  tag: string;
  /** Limite mensal em R$. */
  amount: number;
};

export type Recurring = {
  id: number;
  kind: "entry" | "expense";
  title: string;
  amount: number;
  tag: string;
  /** Dia do mês (1–28) em que o lançamento é gerado. */
  day: number;
  /** 1 = ativo, 0 = pausado. */
  active: number;
  /** Último mês (YYYY-MM) já gerado. */
  last_applied: string;
  created_at: string;
};
