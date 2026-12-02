/** Formatadores e helpers de data/valor (puros, sem dependência de UI). */

export const money = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Formato curto para eixos de gráfico: 950 · 1,5k · 12k · 1,2mi */
export const compactMoney = (n: number) => {
  const a = Math.abs(n);
  const sign = n < 0 ? "−" : "";
  const fmt = (v: number, digits: number) =>
    v.toLocaleString("pt-BR", { maximumFractionDigits: digits });
  if (a >= 1_000_000) return `${sign}${fmt(a / 1_000_000, 1)}mi`;
  if (a >= 10_000) return `${sign}${fmt(a / 1_000, 0)}k`;
  if (a >= 1_000) return `${sign}${fmt(a / 1_000, 1)}k`;
  return `${sign}${fmt(Math.round(a), 0)}`;
};

export const parseMoney = (s: string) => {
  const n = Number(
    String(s).replace(/\./g, "").replace(",", ".").replace(/[^\d.-]/g, "")
  );
  return Number.isFinite(n) ? n : NaN;
};

export const monthKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

export const monthLabel = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  const names = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
  ];
  return `${names[(m || 1) - 1]} ${y}`;
};

/** "2026-11" → "nov" */
export const shortMonth = (key: string) => {
  const names = [
    "jan", "fev", "mar", "abr", "mai", "jun",
    "jul", "ago", "set", "out", "nov", "dez",
  ];
  const m = Number(key.split("-")[1]);
  return names[(m || 1) - 1];
};

export const addMonths = (key: string, n: number) => {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return monthKey(d);
};

export const monthsBetween = (start: string, end: string) => {
  const [y1, m1] = start.split("-").map(Number);
  const [y2, m2] = end.split("-").map(Number);
  return (y2 - y1) * 12 + (m2 - m1);
};

/** "2026-11" → "Nov 2026" */
export const shortMonthYear = (key: string) => {
  const s = shortMonth(key);
  return `${s.charAt(0).toUpperCase()}${s.slice(1)} ${key.split("-")[0]}`;
};
