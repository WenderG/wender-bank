import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, AppState, Share, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SQLiteProvider, useSQLiteContext } from "expo-sqlite";

import { exportBackup, parseBackup, restoreBackup, summarizeBackup } from "./src/backup";
import { applyRecurring, closePendingMonths, expenseSlice, getSetting, initialize, purgeOldData, setSetting } from "./src/db";
import { addMonths, money, monthKey, monthsBetween, parseMoney, shortMonth, shortMonthYear } from "./src/format";
import { LockScreen } from "./src/LockScreen";
import { buildProjection } from "./src/projection";
import { authenticate, lockAvailable } from "./src/security";
import { Shell } from "./src/Shell";
import { useTheme } from "./src/theme";
import type { Budget, ClosedInvoice, Entry, Expense, FormKind, InvoiceDoc, MonthPoint, Recurring, Tab, WalletAdj } from "./src/types";
import { AddScreen } from "./src/screens/AddScreen";
import { AnalysisScreen } from "./src/screens/AnalysisScreen";
import { HomeScreen, type QuickAction } from "./src/screens/HomeScreen";
import { InvoiceScreen, type DeleteTarget } from "./src/screens/InvoiceScreen";

function AppContent() {
  const db = useSQLiteContext();
  const t = useTheme();
  const [tab, setTab] = useState<Tab>("home");
  const currentMonth = monthKey();

  const [entries, setEntries] = useState<Entry[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [wallet, setWallet] = useState<WalletAdj[]>([]);
  const [closedInvoices, setClosedInvoices] = useState<ClosedInvoice[]>([]);
  const [viewDoc, setViewDoc] = useState<InvoiceDoc | null>(null);

  const [fTitle, setFTitle] = useState("");
  const [fAmount, setFAmount] = useState("");
  const [fTag, setFTag] = useState("Geral");
  const [fParcels, setFParcels] = useState("1");
  const [fKind, setFKind] = useState<FormKind>("entry");
  const [editing, setEditing] = useState<DeleteTarget | null>(null);
  const [hidden, setHidden] = useState(false);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [recurring, setRecurring] = useState<Recurring[]>([]);
  const [fRepeat, setFRepeat] = useState(false);
  const [fRepeatDay, setFRepeatDay] = useState(String(Math.min(28, new Date().getDate())));
  const [lockEnabled, setLockEnabled] = useState(false);
  const [lockState, setLockState] = useState<"loading" | "locked" | "open">("loading");
  const lockEnabledRef = useRef(false);
  const backgroundedAt = useRef<number | null>(null);

  async function refresh() {
    // Garante fechamento ao abrir o app (ex.: dia 01 de um novo mês)
    await applyRecurring(db); // antes do fechamento: meses que fecham já saem completos
    await closePendingMonths(db);
    await purgeOldData(db);
    setEntries(await db.getAllAsync<Entry>("SELECT * FROM entries ORDER BY id DESC"));
    setExpenses(await db.getAllAsync<Expense>("SELECT * FROM expenses ORDER BY id DESC"));
    setWallet(await db.getAllAsync<WalletAdj>("SELECT * FROM wallet ORDER BY id DESC"));
    setClosedInvoices(
      await db.getAllAsync<ClosedInvoice>("SELECT * FROM closed_invoices ORDER BY month_key DESC")
    );
    setBudgets(await db.getAllAsync<Budget>("SELECT * FROM budgets ORDER BY id ASC"));
    setRecurring(await db.getAllAsync<Recurring>("SELECT * FROM recurring ORDER BY id DESC"));
  }

  // ---- Bloqueio (biometria / senha do aparelho) ----
  async function unlock() {
    if (await authenticate("Desbloquear WenLux Financial")) {
      backgroundedAt.current = null;
      setLockState("open");
    }
  }

  async function toggleLock() {
    if (lockEnabled) {
      if (!(await authenticate("Confirme para desativar o bloqueio"))) return;
      await setSetting(db, "app_lock", "0");
      lockEnabledRef.current = false;
      setLockEnabled(false);
      return;
    }
    if (!(await lockAvailable())) {
      Alert.alert("Bloqueio indisponível", "Configure uma biometria ou uma senha/PIN de tela nas configurações do Android e tente de novo.");
      return;
    }
    // Só ativa depois de provar que a autenticação funciona (evita se trancar para fora).
    if (!(await authenticate("Confirme para ativar o bloqueio"))) return;
    await setSetting(db, "app_lock", "1");
    lockEnabledRef.current = true;
    setLockEnabled(true);
  }

  useEffect(() => {
    (async () => {
      const on = (await getSetting(db, "app_lock")) === "1";
      if (!on) {
        setLockState("open");
        return;
      }
      if (!(await lockAvailable())) {
        // Sem biometria/senha no aparelho não há como autenticar: libera e desativa para não trancar o usuário.
        await setSetting(db, "app_lock", "0");
        setLockState("open");
        Alert.alert("Bloqueio desativado", "O aparelho não tem mais biometria ou senha de tela configurada.");
        return;
      }
      lockEnabledRef.current = true;
      setLockEnabled(true);
      setLockState("locked");
      unlock();
    })();
  }, []);

  // Volta a bloquear se o app ficou mais de 30 s em segundo plano.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        backgroundedAt.current = Date.now();
      } else if (state === "active" && lockEnabledRef.current && backgroundedAt.current !== null) {
        if (Date.now() - backgroundedAt.current > 30_000) {
          setLockState("locked");
          unlock();
        }
        backgroundedAt.current = null;
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    refresh();
  }, []);

  const carteira = useMemo(() => {
    return (
      wallet.reduce((s, w) => s + (w.kind === "add" ? w.amount : -w.amount), 0) +
      entries.reduce((s, e) => s + e.amount, 0)
    );
  }, [wallet, entries]);

  // Mesma regra das faturas fechadas: parcelas do mês + saídas da carteira.
  const despesasMes = useMemo(
    () =>
      expenses.reduce((s, e) => s + expenseSlice(e, currentMonth), 0) +
      wallet
        .filter((w) => w.month_key === currentMonth && w.kind === "remove")
        .reduce((s, w) => s + w.amount, 0),
    [expenses, wallet, currentMonth]
  );

  const despesasAbertas = useMemo(() => {
    return expenses.reduce((s, e) => {
      const parcels = Math.max(1, e.installments || 1);
      const parcel = e.amount / parcels;
      let left = 0;
      for (let i = 0; i < parcels; i++) {
        const mk = addMonths(e.start_month, i);
        if (mk >= currentMonth) left += parcel;
      }
      return s + left;
    }, 0);
  }, [expenses, currentMonth]);

  const saldoAtual = carteira - despesasAbertas;

  const entradasMes = useMemo(
    () =>
      entries.filter((e) => e.month_key === currentMonth).reduce((s, e) => s + e.amount, 0) +
      wallet
        .filter((w) => w.month_key === currentMonth && w.kind === "add")
        .reduce((s, w) => s + w.amount, 0),
    [entries, wallet, currentMonth]
  );

  const monthExpenses = useMemo(
    () =>
      expenses
        .map((expense) => ({ expense, value: expenseSlice(expense, currentMonth) }))
        .filter((x) => x.value > 0),
    [expenses, currentMonth]
  );

  const projection = useMemo(() => buildProjection(expenses, currentMonth), [expenses, currentMonth]);

  const tagMap = useMemo(() => {
    const map: Record<string, { in: number; out: number }> = {};
    for (const e of entries.filter((x) => x.month_key === currentMonth)) {
      if (!map[e.tag]) map[e.tag] = { in: 0, out: 0 };
      map[e.tag].in += e.amount;
    }
    for (const e of expenses) {
      const v = expenseSlice(e, currentMonth);
      if (v <= 0) continue;
      if (!map[e.tag]) map[e.tag] = { in: 0, out: 0 };
      map[e.tag].out += v;
    }
    // Carteira entra como categoria própria, igual às faturas fechadas.
    for (const w of wallet.filter((x) => x.month_key === currentMonth)) {
      const tag = w.kind === "add" ? "Carteira +" : "Carteira −";
      if (!map[tag]) map[tag] = { in: 0, out: 0 };
      if (w.kind === "add") map[tag].in += w.amount;
      else map[tag].out += w.amount;
    }
    return Object.entries(map).sort((a, b) => b[1].out + b[1].in - (a[1].out + a[1].in));
  }, [entries, expenses, wallet, currentMonth]);

  /**
   * Histórico para os gráficos: faturas fechadas + mês atual (ao vivo).
   * Começa no primeiro mês com dados (máx. 6 meses) e preenche meses sem
   * movimento com zero, para o eixo do tempo não ter "buracos".
   */
  const history = useMemo<MonthPoint[]>(() => {
    const byMonth = new Map<string, { entradas: number; despesas: number }>();
    for (const ci of closedInvoices) {
      try {
        const d = JSON.parse(ci.payload) as InvoiceDoc;
        byMonth.set(ci.month_key, { entradas: d.entradas || 0, despesas: d.despesas || 0 });
      } catch {
        // fatura com payload inválido: ignora
      }
    }
    byMonth.set(currentMonth, { entradas: entradasMes, despesas: despesasMes });
    const first = [...byMonth.keys()].sort()[0];
    const start = monthsBetween(first, currentMonth) > 5 ? addMonths(currentMonth, -5) : first;
    const out: MonthPoint[] = [];
    for (let i = 0; i <= monthsBetween(start, currentMonth); i++) {
      const key = addMonths(start, i);
      const v = byMonth.get(key) ?? { entradas: 0, despesas: 0 };
      out.push({ key, label: shortMonth(key), ...v });
    }
    return out;
  }, [closedInvoices, currentMonth, entradasMes, despesasMes]);

  // Tags: sugestões por tipo e forma "canônica" (evita "moradia" x "Moradia").
  const tagCounts = useMemo(() => {
    const map = new Map<string, Map<string, number>>(); // minúscula -> (grafia -> usos)
    for (const tag of [...entries.map((e) => e.tag), ...expenses.map((e) => e.tag)]) {
      const k = tag.trim().toLowerCase();
      if (!map.has(k)) map.set(k, new Map());
      const forms = map.get(k)!;
      forms.set(tag, (forms.get(tag) || 0) + 1);
    }
    return map;
  }, [entries, expenses]);

  const canonicalTag = (input: string) => {
    const tag = input.trim() || "Geral";
    const forms = tagCounts.get(tag.toLowerCase());
    if (!forms) return tag;
    return [...forms.entries()].sort((a, b) => b[1] - a[1])[0][0];
  };

  const tagSuggestions = useMemo(() => {
    const source = (fKind === "expense" ? expenses : entries).map((e) => e.tag);
    const count = new Map<string, number>();
    for (const tag of source) count.set(tag, (count.get(tag) || 0) + 1);
    const seen = new Set<string>();
    const out: string[] = [];
    for (const [tag] of [...count.entries()].sort((a, b) => b[1] - a[1])) {
      const k = tag.trim().toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(canonicalTag(tag));
    }
    return out.slice(0, 8);
  }, [entries, expenses, fKind, tagCounts]);

  // Comparativo com o mês anterior (só quando há fatura fechada para comparar).
  const prevKey = addMonths(currentMonth, -1);
  const prevMonth = history.find((h) => h.key === prevKey);
  const pctChange = (now: number, before?: number) =>
    before && before > 0 ? ((now - before) / before) * 100 : null;
  const deltaEntradas = pctChange(entradasMes, prevMonth?.entradas);
  const deltaDespesas = pctChange(despesasMes, prevMonth?.despesas);

  const nextInvoice = projection.months[0]
    ? { key: projection.months[0].key, total: projection.months[0].total }
    : null;

  const spentByTag = useMemo(() => {
    const out: Record<string, number> = {};
    for (const [tag, v] of tagMap) {
      const k = tag.trim().toLowerCase();
      out[k] = (out[k] || 0) + v.out;
    }
    return out;
  }, [tagMap]);

  const expenseTagOptions = useMemo(() => {
    const count = new Map<string, number>();
    for (const e of expenses) count.set(e.tag, (count.get(e.tag) || 0) + 1);
    const seen = new Set<string>();
    const out: string[] = [];
    for (const [tag] of [...count.entries()].sort((a, b) => b[1] - a[1])) {
      const k = tag.trim().toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(canonicalTag(tag));
    }
    return out.slice(0, 10);
  }, [expenses, tagCounts]);

  async function saveBudget(tag: string, amount: number) {
    const canon = canonicalTag(tag);
    try {
      const existing = budgets.find((b) => b.tag.trim().toLowerCase() === canon.trim().toLowerCase());
      if (existing) await db.runAsync("UPDATE budgets SET amount = ? WHERE id = ?", amount, existing.id);
      else await db.runAsync("INSERT INTO budgets (tag, amount) VALUES (?, ?)", canon, amount);
      await refresh();
    } catch {
      Alert.alert("Erro", "Não foi possível salvar o orçamento.");
    }
  }

  function confirmDeleteBudget(b: Budget) {
    Alert.alert("Excluir orçamento?", `${b.tag} · ${money(b.amount)}`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Excluir",
        style: "destructive",
        onPress: async () => {
          try {
            await db.runAsync("DELETE FROM budgets WHERE id = ?", b.id);
            await refresh();
          } catch {
            Alert.alert("Erro", "Falha ao excluir.");
          }
        },
      },
    ]);
  }

  function recurringMenu(r: Recurring) {
    const detail = `${r.kind === "entry" ? "Entrada" : "Despesa"} · todo dia ${r.day} · ${money(r.amount)}`;
    Alert.alert(r.title, detail, [
      {
        text: r.active ? "Pausar" : "Retomar (a partir do próximo mês)",
        onPress: async () => {
          try {
            if (r.active) await db.runAsync("UPDATE recurring SET active = 0 WHERE id = ?", r.id);
            else await db.runAsync("UPDATE recurring SET active = 1, last_applied = ? WHERE id = ?", currentMonth, r.id);
            await refresh();
          } catch {
            Alert.alert("Erro", "Não foi possível atualizar.");
          }
        },
      },
      {
        text: "Excluir",
        style: "destructive",
        onPress: async () => {
          try {
            await db.runAsync("DELETE FROM recurring WHERE id = ?", r.id);
            await refresh();
          } catch {
            Alert.alert("Erro", "Falha ao excluir.");
          }
        },
      },
      { text: "Fechar", style: "cancel" },
    ]);
  }

  function resetForm() {
    setFTitle("");
    setFAmount("");
    setFTag("Geral");
    setFParcels("1");
  }

  function startEdit({ table, id }: DeleteTarget) {
    const fmt = (n: number) => n.toFixed(2).replace(".", ",");
    if (table === "entries") {
      const e = entries.find((x) => x.id === id);
      if (!e) return;
      setFKind("entry");
      setFTitle(e.title);
      setFAmount(fmt(e.amount));
      setFTag(e.tag);
      setFParcels("1");
    } else if (table === "expenses") {
      const e = expenses.find((x) => x.id === id);
      if (!e) return;
      setFKind("expense");
      setFTitle(e.title);
      setFAmount(fmt(e.amount));
      setFTag(e.tag);
      setFParcels(String(e.installments || 1));
    } else {
      const w = wallet.find((x) => x.id === id);
      if (!w) return;
      setFKind(w.kind === "add" ? "wallet_add" : "wallet_remove");
      setFTitle(w.title);
      setFAmount(fmt(w.amount));
      setFTag("Geral");
      setFParcels("1");
    }
    setEditing({ table, id, title: "" });
    setTab("add");
  }

  function cancelEdit() {
    resetForm();
    setEditing(null);
    setTab("invoice");
  }

  async function doExport() {
    try {
      const text = await exportBackup(db);
      await Share.share({ title: "Backup WenLux Financial", message: text });
    } catch {
      Alert.alert("Erro", "Não foi possível gerar o backup.");
    }
  }

  function doRestore(text: string) {
    let backup;
    try {
      backup = parseBackup(text);
    } catch (e) {
      Alert.alert("Backup inválido", e instanceof Error ? e.message : "Texto não reconhecido.");
      return;
    }
    Alert.alert(
      "Restaurar backup?",
      `Isso substitui TODOS os dados atuais por: ${summarizeBackup(backup)}.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Restaurar",
          style: "destructive",
          onPress: async () => {
            try {
              await restoreBackup(db, backup);
              setEditing(null);
              await refresh();
              Alert.alert("Pronto", "Backup restaurado.");
            } catch {
              Alert.alert("Erro", "Falha ao restaurar. Seus dados atuais foram mantidos.");
            }
          },
        },
      ]
    );
  }

  async function save() {
    const value = parseMoney(fAmount);
    if (!fTitle.trim() || !Number.isFinite(value) || value <= 0) {
      Alert.alert("Dados inválidos", "Informe nome e um valor positivo.");
      return;
    }

    const repeatDay = Math.floor(Number(fRepeatDay));
    const wantsRepeat =
      !editing &&
      fRepeat &&
      (fKind === "entry" || (fKind === "expense" && Math.max(1, Math.floor(Number(fParcels) || 1)) === 1));
    if (wantsRepeat && !(repeatDay >= 1 && repeatDay <= 28)) {
      Alert.alert("Dia inválido", "Informe um dia do mês entre 1 e 28.");
      return;
    }

    try {
      if (editing) {
        const tag = canonicalTag(fTag);
        if (editing.table === "entries") {
          await db.runAsync("UPDATE entries SET title = ?, amount = ?, tag = ? WHERE id = ?", fTitle.trim(), value, tag, editing.id);
        } else if (editing.table === "expenses") {
          const parcels = Math.max(1, Math.floor(Number(fParcels) || 1));
          await db.runAsync(
            "UPDATE expenses SET title = ?, amount = ?, tag = ?, installments = ? WHERE id = ?",
            fTitle.trim(), value, tag, parcels, editing.id
          );
        } else {
          if (fKind === "wallet_remove") {
            const old = wallet.find((w) => w.id === editing.id);
            if (value > carteira + (old?.amount ?? 0)) {
              Alert.alert("Carteira", "A carteira não pode ficar negativa.");
              return;
            }
          }
          await db.runAsync("UPDATE wallet SET title = ?, amount = ? WHERE id = ?", fTitle.trim(), value, editing.id);
        }
        resetForm();
        setEditing(null);
        await refresh();
        setTab("invoice");
        return;
      }

      if (fKind === "entry") {
        await db.runAsync(
          "INSERT INTO entries (title, amount, tag, month_key, created_at) VALUES (?, ?, ?, ?, ?)",
          fTitle.trim(),
          value,
          canonicalTag(fTag),
          currentMonth,
          new Date().toISOString()
        );
      } else if (fKind === "expense") {
        const parcels = Math.max(1, Math.floor(Number(fParcels) || 1));
        await db.runAsync(
          "INSERT INTO expenses (title, amount, tag, installments, start_month, created_at) VALUES (?, ?, ?, ?, ?, ?)",
          fTitle.trim(),
          value,
          canonicalTag(fTag),
          parcels,
          currentMonth,
          new Date().toISOString()
        );
      } else if (fKind === "wallet_add") {
        await db.runAsync(
          "INSERT INTO wallet (title, amount, kind, month_key, created_at) VALUES (?, ?, 'add', ?, ?)",
          fTitle.trim(),
          value,
          currentMonth,
          new Date().toISOString()
        );
      } else if (fKind === "wallet_remove") {
        if (value > carteira) {
          Alert.alert("Carteira", "A carteira não pode ficar negativa.");
          return;
        }
        await db.runAsync(
          "INSERT INTO wallet (title, amount, kind, month_key, created_at) VALUES (?, ?, 'remove', ?, ?)",
          fTitle.trim(),
          value,
          currentMonth,
          new Date().toISOString()
        );
      }

      if (wantsRepeat) {
        // Começa no mês seguinte: o lançamento acima já cobre o mês atual (sem duplicar).
        await db.runAsync(
          "INSERT INTO recurring (kind, title, amount, tag, day, active, last_applied, created_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?)",
          fKind,
          fTitle.trim(),
          value,
          canonicalTag(fTag),
          repeatDay,
          currentMonth,
          new Date().toISOString()
        );
      }

      setFTitle("");
      setFAmount("");
      setFTag("Geral");
      setFParcels("1");
      setFRepeat(false);
      await refresh();
      setTab(fKind === "expense" ? "invoice" : "home");
    } catch {
      Alert.alert("Erro", "Não foi possível salvar.");
    }
  }

  function confirmDelete({ table, id, title }: DeleteTarget) {
    Alert.alert("Excluir?", title, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Excluir",
        style: "destructive",
        onPress: async () => {
          try {
            if (table === "entries") await db.runAsync("DELETE FROM entries WHERE id = ?", id);
            else if (table === "wallet") await db.runAsync("DELETE FROM wallet WHERE id = ?", id);
            else await db.runAsync("DELETE FROM expenses WHERE id = ?", id);
            if (editing && editing.table === table && editing.id === id) {
              resetForm();
              setEditing(null);
            }
            await refresh();
          } catch {
            Alert.alert("Erro", "Falha ao excluir.");
          }
        },
      },
    ]);
  }

  function onQuick(a: QuickAction) {
    if (a === "entry" || a === "expense") {
      setFKind(a);
      setTab("add");
    } else {
      setTab(a);
    }
  }

  if (lockState === "loading") return <View style={{ flex: 1, backgroundColor: t.header }} />;
  if (lockState === "locked") return <LockScreen onUnlock={unlock} />;

  return (
    <Shell t={t} tab={tab} onTab={setTab} monthText={shortMonthYear(currentMonth)}>
      {tab === "home" && (
        <HomeScreen
          t={t}
          saldoAtual={saldoAtual}
          carteira={carteira}
          despesasAbertas={despesasAbertas}
          entradasMes={entradasMes}
          despesasMes={despesasMes}
          deltaEntradas={deltaEntradas}
          deltaDespesas={deltaDespesas}
          prevLabel={shortMonth(prevKey)}
          nextInvoice={nextInvoice}
          hidden={hidden}
          onToggleHidden={() => setHidden((h) => !h)}
          onQuick={onQuick}
          onExport={doExport}
          onRestore={doRestore}
          lockEnabled={lockEnabled}
          onToggleLock={toggleLock}
        />
      )}
      {tab === "invoice" && (
        <InvoiceScreen
          t={t}
          currentMonth={currentMonth}
          saldoAtual={saldoAtual}
          entradasMes={entradasMes}
          despesasMes={despesasMes}
          entries={entries}
          wallet={wallet}
          monthExpenses={monthExpenses}
          closedInvoices={closedInvoices}
          projection={projection.months}
          viewDoc={viewDoc}
          onOpenDoc={setViewDoc}
          onCloseDoc={() => setViewDoc(null)}
          onDelete={confirmDelete}
          onEdit={startEdit}
          recurring={recurring}
          onRecurringMenu={recurringMenu}
        />
      )}
      {tab === "add" && (
        <AddScreen
          t={t}
          kind={fKind}
          onKind={setFKind}
          title={fTitle}
          onTitle={setFTitle}
          amount={fAmount}
          onAmount={setFAmount}
          tag={fTag}
          onTag={setFTag}
          parcels={fParcels}
          onParcels={setFParcels}
          onSave={save}
          editing={editing !== null}
          onCancelEdit={cancelEdit}
          tagSuggestions={tagSuggestions}
          repeat={fRepeat}
          onRepeat={() => setFRepeat((v) => !v)}
          repeatDay={fRepeatDay}
          onRepeatDay={setFRepeatDay}
        />
      )}
      {tab === "analysis" && (
        <AnalysisScreen
          t={t}
          currentMonth={currentMonth}
          history={history}
          projection={projection}
          entradasMes={entradasMes}
          despesasMes={despesasMes}
          tagMap={tagMap}
          budgets={budgets}
          spentByTag={spentByTag}
          tagOptions={expenseTagOptions}
          onSaveBudget={saveBudget}
          onDeleteBudget={confirmDeleteBudget}
        />
      )}
    </Shell>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SQLiteProvider databaseName="wenderbank_v2.db" onInit={initialize}>
        <AppContent />
      </SQLiteProvider>
    </SafeAreaProvider>
  );
}
