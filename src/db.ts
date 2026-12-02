import type { SQLiteDatabase } from "expo-sqlite";
import type { Entry, Expense, InvoiceDoc, Recurring, WalletAdj } from "./types";
import { addMonths, monthKey, monthLabel, monthsBetween } from "./format";

export function expenseSlice(exp: Expense, mk: string) {
  const parcels = Math.max(1, exp.installments || 1);
  const idx = monthsBetween(exp.start_month, mk);
  if (idx < 0 || idx >= parcels) return 0;
  return exp.amount / parcels;
}

async function buildInvoiceDoc(db: SQLiteDatabase, mk: string): Promise<InvoiceDoc> {
  const entries = await db.getAllAsync<Entry>(
    "SELECT * FROM entries WHERE month_key = ? ORDER BY id ASC",
    mk
  );
  const wallet = await db.getAllAsync<WalletAdj>(
    "SELECT * FROM wallet WHERE month_key = ? ORDER BY id ASC",
    mk
  );
  const expenses = await db.getAllAsync<Expense>("SELECT * FROM expenses ORDER BY id ASC");

  const items: InvoiceDoc["items"] = [];
  let entradas = 0;
  let despesas = 0;

  for (const e of entries) {
    items.push({ title: e.title, tag: e.tag, amount: e.amount, kind: "in" });
    entradas += e.amount;
  }
  for (const w of wallet) {
    if (w.kind === "add") {
      items.push({ title: w.title, tag: "Carteira +", amount: w.amount, kind: "in" });
      entradas += w.amount;
    } else {
      items.push({ title: w.title, tag: "Carteira −", amount: w.amount, kind: "out" });
      despesas += w.amount;
    }
  }
  for (const e of expenses) {
    const v = expenseSlice(e, mk);
    if (v <= 0) continue;
    const parcels = Math.max(1, e.installments || 1);
    const idx = monthsBetween(e.start_month, mk) + 1;
    const tag =
      parcels > 1 ? `${e.tag} · ${idx}/${parcels}x` : e.tag;
    items.push({ title: e.title, tag, amount: v, kind: "out" });
    despesas += v;
  }

  return {
    month_key: mk,
    entradas,
    despesas,
    resultado: entradas - despesas,
    items,
  };
}

async function getCarteiraBalance(db: SQLiteDatabase) {
  const entries = await db.getAllAsync<Entry>("SELECT amount FROM entries");
  const wallet = await db.getAllAsync<WalletAdj>("SELECT amount, kind FROM wallet");
  const fromEntries = entries.reduce((s: number, e: any) => s + e.amount, 0);
  const fromWallet = wallet.reduce(
    (s: number, w: any) => s + (w.kind === "add" ? w.amount : -w.amount),
    0
  );
  return fromEntries + fromWallet;
}

async function monthExpenseTotal(db: SQLiteDatabase, mk: string) {
  const expenses = await db.getAllAsync<Expense>("SELECT * FROM expenses");
  return expenses.reduce((s: number, e: Expense) => s + expenseSlice(e, mk), 0);
}

export async function closePendingMonths(db: SQLiteDatabase) {
  const current = monthKey();
  // Fecha qualquer mês anterior ao atual que ainda não tenha documento
  const monthsSet = new Set<string>();
  const entryMonths = await db.getAllAsync<{ month_key: string }>(
    "SELECT DISTINCT month_key FROM entries"
  );
  const walletMonths = await db.getAllAsync<{ month_key: string }>(
    "SELECT DISTINCT month_key FROM wallet"
  );
  for (const r of entryMonths) monthsSet.add(r.month_key);
  for (const r of walletMonths) monthsSet.add(r.month_key);

  // Também considera meses cobertos por parcelas de despesas
  const expenses = await db.getAllAsync<Expense>("SELECT * FROM expenses");
  for (const e of expenses) {
    const parcels = Math.max(1, e.installments || 1);
    for (let i = 0; i < parcels; i++) {
      monthsSet.add(addMonths(e.start_month, i));
    }
  }

  const toClose = [...monthsSet].filter((m) => m < current).sort();
  for (const mk of toClose) {
    const exists = await db.getFirstAsync<{ c: number }>(
      "SELECT COUNT(*) as c FROM closed_invoices WHERE month_key = ?",
      mk
    );
    if (exists && exists.c > 0) continue;

    const doc = await buildInvoiceDoc(db, mk);
    // Só grava se houver algum movimento
    if (doc.items.length === 0) continue;

    // --- Acerto na virada do mês ---
    // Desconta as despesas do mês da carteira.
    // Sobra fica para o mês seguinte.
    // Se faltar, gera dívida (despesa) com o valor em aberto.
    const expenseTotal = await monthExpenseTotal(db, mk);
    const carteiraBefore = await getCarteiraBalance(db);
    let paid = 0;
    let shortfall = 0;

    if (expenseTotal > 0) {
      paid = Math.min(Math.max(0, carteiraBefore), expenseTotal);
      shortfall = Math.max(0, expenseTotal - paid);

      if (paid > 0) {
        await db.runAsync(
          "INSERT INTO wallet (title, amount, kind, month_key, created_at) VALUES (?, ?, 'remove', ?, ?)",
          `Fechamento · ${monthLabel(mk)}`,
          paid,
          mk,
          new Date().toISOString()
        );
      }

      if (shortfall > 0) {
        // Dívida gerada no mês atual (já virado), para continuar cobrando
        await db.runAsync(
          "INSERT INTO expenses (title, amount, tag, installments, start_month, created_at) VALUES (?, ?, ?, 1, ?, ?)",
          `Saldo em aberto · ${monthLabel(mk)}`,
          shortfall,
          "Acerto",
          current,
          new Date().toISOString()
        );
      }
    }

    const enriched = {
      ...doc,
      settlement: {
        despesas_mes: expenseTotal,
        pago_da_carteira: paid,
        divida_gerada: shortfall,
        carteira_antes: carteiraBefore,
        carteira_depois: carteiraBefore - paid,
      },
    };

    await db.runAsync(
      "INSERT INTO closed_invoices (month_key, payload, created_at) VALUES (?, ?, ?)",
      mk,
      JSON.stringify(enriched),
      new Date().toISOString()
    );
  }
}

export async function purgeOldData(db: SQLiteDatabase) {
  const cutoff = addMonths(monthKey(), -6);
  await db.runAsync("DELETE FROM entries WHERE month_key < ?", cutoff);
  await db.runAsync("DELETE FROM wallet WHERE month_key < ?", cutoff);
  await db.runAsync("DELETE FROM closed_invoices WHERE month_key < ?", cutoff);
  const allExp = await db.getAllAsync<Expense>("SELECT * FROM expenses");
  for (const e of allExp) {
    const last = addMonths(e.start_month, Math.max(0, (e.installments || 1) - 1));
    if (last < cutoff) {
      await db.runAsync("DELETE FROM expenses WHERE id = ?", e.id);
    }
  }
}

export async function initialize(db: SQLiteDatabase) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      amount REAL NOT NULL,
      tag TEXT NOT NULL DEFAULT 'Geral',
      month_key TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      amount REAL NOT NULL,
      tag TEXT NOT NULL DEFAULT 'Geral',
      installments INTEGER NOT NULL DEFAULT 1,
      start_month TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS wallet (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      amount REAL NOT NULL,
      kind TEXT NOT NULL,
      month_key TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS closed_invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      month_key TEXT NOT NULL UNIQUE,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  await ensureExtraTables(db);
  await applyRecurring(db);
  await closePendingMonths(db);
  await purgeOldData(db);
}

/** Tabelas adicionadas depois da v1 — só criam se não existirem (não tocam nos dados). */
async function ensureExtraTables(db: SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS budgets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tag TEXT NOT NULL UNIQUE COLLATE NOCASE,
      amount REAL NOT NULL
    );
    CREATE TABLE IF NOT EXISTS recurring (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      amount REAL NOT NULL,
      tag TEXT NOT NULL DEFAULT 'Geral',
      day INTEGER NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      last_applied TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}

/**
 * Gera os lançamentos recorrentes devidos. DEVE rodar antes de closePendingMonths:
 * assim, se o app ficou dias fechado, os meses que vão fechar já saem completos.
 * Nunca gera antes do mês seguinte à criação (last_applied começa no mês atual) e,
 * no mês corrente, só depois que o dia configurado chegou.
 */
export async function applyRecurring(db: SQLiteDatabase, now = new Date()) {
  const current = monthKey(now);
  const rows = await db.getAllAsync<Recurring>("SELECT * FROM recurring WHERE active = 1");
  for (const r of rows) {
    const due: string[] = [];
    for (let m = addMonths(r.last_applied, 1); m <= current; m = addMonths(m, 1)) {
      if (m === current && now.getDate() < r.day) break;
      due.push(m);
    }
    if (due.length === 0) continue;
    const months = due.slice(-7); // retenção é de 6 meses; não há por que gerar mais
    await db.withTransactionAsync(async () => {
      for (const m of months) {
        const [y, mo] = m.split("-").map(Number);
        const createdAt = new Date(y, mo - 1, r.day, 12).toISOString();
        if (r.kind === "entry") {
          await db.runAsync(
            "INSERT INTO entries (title, amount, tag, month_key, created_at) VALUES (?, ?, ?, ?, ?)",
            r.title, r.amount, r.tag, m, createdAt
          );
        } else {
          await db.runAsync(
            "INSERT INTO expenses (title, amount, tag, installments, start_month, created_at) VALUES (?, ?, ?, 1, ?, ?)",
            r.title, r.amount, r.tag, m, createdAt
          );
        }
      }
      await db.runAsync("UPDATE recurring SET last_applied = ? WHERE id = ?", due[due.length - 1], r.id);
    });
  }
}

export async function getSetting(db: SQLiteDatabase, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = ?", key);
  return row ? row.value : null;
}

export async function setSetting(db: SQLiteDatabase, key: string, value: string) {
  await db.runAsync("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", key, value);
}
