import type { SQLiteDatabase } from "expo-sqlite";
import type { Budget, ClosedInvoice, Entry, Expense, Recurring, WalletAdj } from "./types";

export type Backup = {
  app: "wenlux-financial";
  version: 1;
  exported_at: string;
  entries: Entry[];
  expenses: Expense[];
  wallet: WalletAdj[];
  closed_invoices: ClosedInvoice[];
  /** Opcionais: backups antigos não têm estas listas (e então não alteram os dados atuais). */
  budgets?: Budget[];
  recurring?: Recurring[];
};

export async function exportBackup(db: SQLiteDatabase): Promise<string> {
  const backup: Backup = {
    app: "wenlux-financial",
    version: 1,
    exported_at: new Date().toISOString(),
    entries: await db.getAllAsync<Entry>("SELECT * FROM entries ORDER BY id ASC"),
    expenses: await db.getAllAsync<Expense>("SELECT * FROM expenses ORDER BY id ASC"),
    wallet: await db.getAllAsync<WalletAdj>("SELECT * FROM wallet ORDER BY id ASC"),
    closed_invoices: await db.getAllAsync<ClosedInvoice>("SELECT * FROM closed_invoices ORDER BY id ASC"),
    budgets: await db.getAllAsync<Budget>("SELECT * FROM budgets ORDER BY id ASC"),
    recurring: await db.getAllAsync<Recurring>("SELECT * FROM recurring ORDER BY id ASC"),
  };
  return JSON.stringify(backup);
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string";
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isInt = (v: unknown): v is number => isNum(v) && Number.isInteger(v);
const isMonth = (v: unknown): v is string => isStr(v) && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);

function list(raw: Record<string, unknown>, key: string, check: (r: Record<string, unknown>) => boolean) {
  const arr = raw[key];
  if (!Array.isArray(arr)) throw new Error(`Backup sem a lista "${key}".`);
  arr.forEach((r, i) => {
    if (!isObj(r) || !check(r)) throw new Error(`Registro inválido em "${key}" (item ${i + 1}).`);
  });
  return arr;
}

/** Lê e valida o texto de um backup. Lança Error com mensagem em português. */
export function parseBackup(text: string): Backup {
  // Tolera texto extra colado junto (ex.: mensagem do WhatsApp antes/depois do JSON).
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  let raw: unknown;
  try {
    raw = JSON.parse(start >= 0 && end > start ? text.slice(start, end + 1) : text);
  } catch {
    throw new Error("O texto colado não é um backup válido.");
  }
  if (!isObj(raw) || raw.app !== "wenlux-financial") throw new Error("Este texto não é um backup do WenLux Financial.");
  if (raw.version !== 1) throw new Error("Versão de backup não suportada.");

  const base = (r: Record<string, unknown>) => isInt(r.id) && isStr(r.title) && isNum(r.amount) && r.amount >= 0 && isStr(r.created_at);
  const entries = list(raw, "entries", (r) => base(r) && isStr(r.tag) && isMonth(r.month_key)) as Entry[];
  const expenses = list(
    raw,
    "expenses",
    (r) => base(r) && isStr(r.tag) && isInt(r.installments) && r.installments >= 1 && isMonth(r.start_month)
  ) as Expense[];
  const wallet = list(
    raw,
    "wallet",
    (r) => base(r) && (r.kind === "add" || r.kind === "remove") && isMonth(r.month_key)
  ) as WalletAdj[];
  const closed = list(raw, "closed_invoices", (r) => {
    if (!isInt(r.id) || !isMonth(r.month_key) || !isStr(r.payload) || !isStr(r.created_at)) return false;
    try {
      return isObj(JSON.parse(r.payload as string));
    } catch {
      return false;
    }
  }) as ClosedInvoice[];

  const budgets =
    raw.budgets === undefined
      ? undefined
      : (list(raw, "budgets", (r) => isInt(r.id) && isStr(r.tag) && isNum(r.amount) && r.amount > 0) as Budget[]);
  const recurring =
    raw.recurring === undefined
      ? undefined
      : (list(
          raw,
          "recurring",
          (r) =>
            isInt(r.id) &&
            (r.kind === "entry" || r.kind === "expense") &&
            isStr(r.title) &&
            isNum(r.amount) &&
            r.amount >= 0 &&
            isStr(r.tag) &&
            isInt(r.day) &&
            r.day >= 1 &&
            r.day <= 28 &&
            (r.active === 0 || r.active === 1) &&
            isMonth(r.last_applied) &&
            isStr(r.created_at)
        ) as Recurring[]);

  const months = closed.map((c) => c.month_key);
  if (new Set(months).size !== months.length) throw new Error('Backup com faturas fechadas repetidas.');

  return {
    app: "wenlux-financial",
    version: 1,
    exported_at: isStr(raw.exported_at) ? raw.exported_at : "",
    entries,
    expenses,
    wallet,
    closed_invoices: closed,
    ...(budgets ? { budgets } : {}),
    ...(recurring ? { recurring } : {}),
  };
}

export const summarizeBackup = (b: Backup) =>
  `${b.entries.length} entradas, ${b.expenses.length} despesas, ${b.wallet.length} movimentos de carteira e ${b.closed_invoices.length} faturas fechadas` +
  (b.budgets ? `, ${b.budgets.length} orçamentos` : "") +
  (b.recurring ? ` e ${b.recurring.length} recorrentes` : "");

/** Substitui TODOS os dados. Roda em transação: se falhar, nada é alterado. */
export async function restoreBackup(db: SQLiteDatabase, b: Backup): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync("DELETE FROM entries");
    await db.runAsync("DELETE FROM expenses");
    await db.runAsync("DELETE FROM wallet");
    await db.runAsync("DELETE FROM closed_invoices");
    for (const e of b.entries) {
      await db.runAsync(
        "INSERT INTO entries (id, title, amount, tag, month_key, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        e.id, e.title, e.amount, e.tag, e.month_key, e.created_at
      );
    }
    for (const e of b.expenses) {
      await db.runAsync(
        "INSERT INTO expenses (id, title, amount, tag, installments, start_month, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        e.id, e.title, e.amount, e.tag, e.installments, e.start_month, e.created_at
      );
    }
    for (const w of b.wallet) {
      await db.runAsync(
        "INSERT INTO wallet (id, title, amount, kind, month_key, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        w.id, w.title, w.amount, w.kind, w.month_key, w.created_at
      );
    }
    if (b.budgets) {
      await db.runAsync("DELETE FROM budgets");
      for (const x of b.budgets) {
        await db.runAsync("INSERT INTO budgets (id, tag, amount) VALUES (?, ?, ?)", x.id, x.tag, x.amount);
      }
    }
    if (b.recurring) {
      await db.runAsync("DELETE FROM recurring");
      for (const x of b.recurring) {
        await db.runAsync(
          "INSERT INTO recurring (id, kind, title, amount, tag, day, active, last_applied, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
          x.id, x.kind, x.title, x.amount, x.tag, x.day, x.active, x.last_applied, x.created_at
        );
      }
    }
    for (const c of b.closed_invoices) {
      await db.runAsync(
        "INSERT INTO closed_invoices (id, month_key, payload, created_at) VALUES (?, ?, ?, ?)",
        c.id, c.month_key, c.payload, c.created_at
      );
    }
  });
}
