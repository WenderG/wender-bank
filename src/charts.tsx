import React, { useCallback, useMemo, useState } from "react";
import { type LayoutChangeEvent, Pressable, Text, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Stop,
  Text as SvgText,
} from "react-native-svg";
import { compactMoney, money } from "./format";
import { alpha, tabular, type Theme } from "./theme";
import type { MonthPoint } from "./types";

/* ────────────────────────────────────────────────────────────────────────────
 * Geometria (funções puras)
 * ──────────────────────────────────────────────────────────────────────────── */

export type Range = { min: number; max: number; step: number };

/**
 * Escala "bonita" para eixos: arredonda o intervalo para passos de 1/2/5 × 10ⁿ,
 * sempre incluindo o zero.
 */
export function niceRange(min: number, max: number, ticks = 4): Range {
  const lo = Math.min(0, min);
  const hi = Math.max(0, max);
  if (hi === lo) return { min: 0, max: 1, step: 0.25 };
  const raw = (hi - lo) / ticks;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / pow;
  const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  const step = nf * pow;
  return {
    min: Math.floor(lo / step) * step,
    max: Math.ceil(hi / step) * step,
    step,
  };
}

export function tickValues(r: Range): number[] {
  const out: number[] = [];
  const count = Math.round((r.max - r.min) / r.step);
  for (let i = 0; i <= count; i++) out.push(Math.round((r.min + i * r.step) / r.step) * r.step);
  return out;
}

/** Barra com cantos arredondados só no topo. */
export function roundedTopBarPath(x: number, y: number, w: number, h: number, radius: number) {
  const r = Math.max(0, Math.min(radius, w / 2, h));
  return [
    `M${x},${y + h}`,
    `L${x},${y + r}`,
    `Q${x},${y} ${x + r},${y}`,
    `L${x + w - r},${y}`,
    `Q${x + w},${y} ${x + w},${y + r}`,
    `L${x + w},${y + h}`,
    "Z",
  ].join(" ");
}

export function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

/** Arco no sentido horário de a0 a a1 (graus; 0° = 3h, −90° = topo). */
export function arcPath(cx: number, cy: number, r: number, a0: number, a1: number) {
  const s = polar(cx, cy, r, a0);
  const e = polar(cx, cy, r, a1);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M${s.x.toFixed(2)},${s.y.toFixed(2)} A${r},${r} 0 ${large} 1 ${e.x.toFixed(2)},${e.y.toFixed(2)}`;
}

export type Slice = { label: string; value: number; pct: number; color: string };

/** Ordena, agrupa o "rabo" em "Outras" (máx. 6 fatias) e atribui cores. */
export function buildSlices(
  items: { label: string; value: number }[],
  palette: string[],
  otherColor: string,
  maxSlices = 6
): Slice[] {
  const positive = items.filter((i) => i.value > 0).sort((a, b) => b.value - a.value);
  const total = positive.reduce((s, i) => s + i.value, 0);
  if (total <= 0) return [];
  let base = positive;
  let others = 0;
  if (positive.length > maxSlices) {
    base = positive.slice(0, maxSlices - 1);
    others = positive.slice(maxSlices - 1).reduce((s, i) => s + i.value, 0);
  }
  const slices: Slice[] = base.map((i, idx) => ({
    label: i.label,
    value: i.value,
    pct: (i.value / total) * 100,
    color: palette[idx % palette.length],
  }));
  if (others > 0) {
    slices.push({ label: "Outras", value: others, pct: (others / total) * 100, color: otherColor });
  }
  return slices;
}

const pctLabel = (p: number) => (p < 1 ? "<1%" : `${Math.round(p)}%`);

/* ────────────────────────────────────────────────────────────────────────────
 * Utilitários de UI dos gráficos
 * ──────────────────────────────────────────────────────────────────────────── */

function useMeasuredWidth() {
  const [width, setWidth] = useState(0);
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const w = Math.floor(e.nativeEvent.layout.width);
    setWidth((prev) => (prev === w ? prev : w));
  }, []);
  return [width, onLayout] as const;
}

export function LegendDot({ t, color, label }: { t: Theme; color: string; label: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color }} />
      <Text style={{ color: t.muted, fontSize: 12, fontWeight: "600" }}>{label}</Text>
    </View>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
 * Gráfico de COLUNAS — entradas × despesas por mês
 * ──────────────────────────────────────────────────────────────────────────── */

export function ColumnChart({ t, data }: { t: Theme; data: MonthPoint[] }) {
  const [width, onLayout] = useMeasuredWidth();
  const H = 208;
  const padL = 38;
  const padR = 6;
  const padT = 16;
  const padB = 26;
  const n = data.length;
  const inColor = t.chartIn[0];
  const outColor = t.chartOut[0];

  const maxV = Math.max(0, ...data.flatMap((d) => [d.entradas, d.despesas]));
  const range = niceRange(0, maxV);
  const ticks = tickValues(range);

  const plotW = Math.max(0, width - padL - padR);
  const plotH = H - padT - padB;
  const yOf = (v: number) => padT + plotH - ((v - range.min) / (range.max - range.min)) * plotH;
  const baseY = yOf(0);
  const groupW = n > 0 ? plotW / n : 0;
  const barW = Math.max(6, Math.min(26, groupW * 0.27));
  const gap = 4;
  const showValues = n <= 3;

  const a11y =
    "Gráfico de colunas de entradas e despesas por mês. " +
    data.map((d) => `${d.label}: entradas ${money(d.entradas)}, despesas ${money(d.despesas)}.`).join(" ");

  return (
    <View onLayout={onLayout} accessible accessibilityRole="image" accessibilityLabel={a11y}>
      <View style={{ height: H }}>
        {width > 0 && n > 0 && (
          <Svg width={width} height={H}>
            {ticks.map((v) => (
              <React.Fragment key={`g-${v}`}>
                <Line
                  x1={padL}
                  x2={width - padR}
                  y1={yOf(v)}
                  y2={yOf(v)}
                  stroke={t.grid}
                  strokeWidth={v === 0 ? 1.5 : 1}
                />
                <SvgText
                  x={padL - 8}
                  y={yOf(v) + 3.5}
                  fontSize={10}
                  fill={t.muted}
                  textAnchor="end"
                >
                  {compactMoney(v)}
                </SvgText>
              </React.Fragment>
            ))}

            {data.map((d, i) => {
              const cx = padL + groupW * (i + 0.5);
              const isCurrent = i === n - 1;
              const op = n > 1 && !isCurrent ? 0.55 : 1;
              const bars = [
                { v: d.entradas, x: cx - gap / 2 - barW, color: inColor, ink: t.income },
                { v: d.despesas, x: cx + gap / 2, color: outColor, ink: t.expense },
              ];
              return (
                <React.Fragment key={d.key}>
                  {bars.map((b, k) => {
                    if (b.v <= 0) return null;
                    const h = Math.max(2, baseY - yOf(b.v));
                    const top = baseY - h;
                    return (
                      <React.Fragment key={k}>
                        <Path
                          d={roundedTopBarPath(b.x, top, barW, h, 5)}
                          fill={b.color}
                          opacity={op}
                        />
                        {showValues && (
                          <SvgText
                            x={b.x + barW / 2}
                            y={top - 5}
                            fontSize={10}
                            fontWeight="700"
                            fill={b.ink}
                            textAnchor="middle"
                          >
                            {compactMoney(b.v)}
                          </SvgText>
                        )}
                      </React.Fragment>
                    );
                  })}
                  <SvgText
                    x={cx}
                    y={H - 8}
                    fontSize={11}
                    fontWeight={isCurrent ? "800" : "600"}
                    fill={isCurrent ? t.text : t.muted}
                    textAnchor="middle"
                  >
                    {d.label}
                  </SvgText>
                </React.Fragment>
              );
            })}
          </Svg>
        )}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 18, marginTop: 6 }}>
        <LegendDot t={t} color={inColor} label="Entradas" />
        <LegendDot t={t} color={outColor} label="Despesas" />
      </View>
    </View>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
 * Gráfico de LINHA — evolução do resultado mensal (entradas − despesas)
 * ──────────────────────────────────────────────────────────────────────────── */

export function ResultLineChart({ t, data }: { t: Theme; data: MonthPoint[] }) {
  const [width, onLayout] = useMeasuredWidth();
  const H = 196;
  const padL = 44;
  const padR = 14;
  const padT = 22;
  const padB = 26;
  const inset = 12;
  const n = data.length;
  const lineColor = t.accent;

  const vals = data.map((d) => d.entradas - d.despesas);
  const range = niceRange(Math.min(0, ...vals), Math.max(0, ...vals));
  const ticks = tickValues(range);

  const plotW = Math.max(0, width - padL - padR);
  const plotH = H - padT - padB;
  const yOf = (v: number) => padT + plotH - ((v - range.min) / (range.max - range.min)) * plotH;
  const xOf = (i: number) =>
    n === 1 ? padL + plotW / 2 : padL + inset + ((plotW - inset * 2) * i) / (n - 1);

  const pts = vals.map((v, i) => ({ x: xOf(i), y: yOf(v), v }));
  const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
  const bottom = padT + plotH;
  const areaPath =
    n > 1 ? `${linePath} L${pts[n - 1].x.toFixed(2)},${bottom} L${pts[0].x.toFixed(2)},${bottom} Z` : "";
  const last = pts[n - 1];

  const a11y =
    "Gráfico de linha do resultado mensal. " +
    data.map((d, i) => `${d.label}: ${money(vals[i])}.`).join(" ");

  return (
    <View onLayout={onLayout} accessible accessibilityRole="image" accessibilityLabel={a11y}>
      <View style={{ height: H }}>
        {width > 0 && n > 0 && (
          <Svg width={width} height={H}>
            <Defs>
              <LinearGradient id="resultArea" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={lineColor} stopOpacity={0.28} />
                <Stop offset="1" stopColor={lineColor} stopOpacity={0} />
              </LinearGradient>
            </Defs>

            {ticks.map((v) => (
              <React.Fragment key={`g-${v}`}>
                <Line
                  x1={padL}
                  x2={width - padR}
                  y1={yOf(v)}
                  y2={yOf(v)}
                  stroke={t.grid}
                  strokeWidth={v === 0 ? 1.5 : 1}
                  strokeDasharray={v === 0 ? undefined : [3, 4]}
                />
                <SvgText
                  x={padL - 8}
                  y={yOf(v) + 3.5}
                  fontSize={10}
                  fill={t.muted}
                  textAnchor="end"
                >
                  {compactMoney(v)}
                </SvgText>
              </React.Fragment>
            ))}

            {n > 1 && <Path d={areaPath} fill="url(#resultArea)" />}
            {n > 1 && (
              <Path
                d={linePath}
                stroke={lineColor}
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            )}

            {pts.map((p, i) => {
              const isLast = i === n - 1;
              const c = p.v >= 0 ? t.chartIn[0] : t.chartOut[0];
              return (
                <React.Fragment key={data[i].key}>
                  {isLast && <Circle cx={p.x} cy={p.y} r={11} fill={alpha(c, 0.18)} />}
                  <Circle
                    cx={p.x}
                    cy={p.y}
                    r={isLast ? 5.5 : 4.5}
                    fill={c}
                    stroke={t.card}
                    strokeWidth={2.5}
                  />
                  <SvgText
                    x={p.x}
                    y={H - 8}
                    fontSize={11}
                    fontWeight={isLast ? "800" : "600"}
                    fill={isLast ? t.text : t.muted}
                    textAnchor="middle"
                  >
                    {data[i].label}
                  </SvgText>
                </React.Fragment>
              );
            })}

            <SvgText
              x={last.x}
              y={last.y - 15 < padT - 6 ? last.y + 24 : last.y - 15}
              fontSize={11}
              fontWeight="800"
              fill={last.v >= 0 ? t.income : t.expense}
              textAnchor={n > 1 ? "end" : "middle"}
            >
              {money(last.v)}
            </SvgText>
          </Svg>
        )}
      </View>
    </View>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
 * Gráfico de SETOR (rosca) — divisão por categorias, interativo
 * ──────────────────────────────────────────────────────────────────────────── */

export function DonutChart({
  t,
  items,
  palette,
  totalLabel = "Total",
}: {
  t: Theme;
  items: { label: string; value: number }[];
  palette: string[];
  totalLabel?: string;
}) {
  const [sel, setSel] = useState<number | null>(null);
  const slices = useMemo(
    () => buildSlices(items, palette, t.chartOther),
    [items, palette, t.chartOther]
  );
  if (slices.length === 0) return null;

  const total = slices.reduce((s, x) => s + x.value, 0);
  const size = 176;
  const stroke = 24;
  const r = 72;
  const c = size / 2;
  const gapDeg = slices.length > 1 ? 2.5 : 0;
  const selected = sel !== null && sel < slices.length ? slices[sel] : null;

  let cursor = -90;
  const arcs = slices.map((s) => {
    const sweep = (s.pct / 100) * 360;
    const a0 = cursor + gapDeg / 2;
    const a1 = Math.max(cursor + sweep - gapDeg / 2, a0 + 0.8);
    cursor += sweep;
    return { a0, a1 };
  });

  const toggle = (i: number) => setSel((cur) => (cur === i ? null : i));
  const a11y =
    "Gráfico de setores por categoria. " +
    slices.map((s) => `${s.label}: ${pctLabel(s.pct)}, ${money(s.value)}.`).join(" ");

  return (
    <View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={a11y}
        style={{ alignItems: "center", marginBottom: 14 }}
      >
        <View style={{ width: size, height: size }}>
          <Svg width={size} height={size}>
            {slices.length === 1 ? (
              <Circle
                cx={c}
                cy={c}
                r={r}
                stroke={slices[0].color}
                strokeWidth={stroke}
                fill="none"
                onPress={() => toggle(0)}
              />
            ) : (
              slices.map((s, i) => (
                <Path
                  key={s.label}
                  d={arcPath(c, c, r, arcs[i].a0, arcs[i].a1)}
                  stroke={s.color}
                  strokeWidth={sel === i ? stroke + 4 : stroke}
                  strokeLinecap="butt"
                  fill="none"
                  opacity={sel === null || sel === i ? 1 : 0.35}
                  onPress={() => toggle(i)}
                />
              ))
            )}
          </Svg>
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: size,
              height: size,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View style={{ width: 104, alignItems: "center" }}>
              <Text
                numberOfLines={1}
                style={{ color: t.muted, fontSize: 11, fontWeight: "700", letterSpacing: 0.6 }}
              >
                {selected ? selected.label.toUpperCase() : totalLabel.toUpperCase()}
              </Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.6}
                style={[
                  {
                    color: t.text,
                    fontSize: 18,
                    fontWeight: "800",
                    marginTop: 3,
                    width: 104,
                    textAlign: "center",
                  },
                  tabular,
                ]}
              >
                {money(selected ? selected.value : total)}
              </Text>
              <Text style={{ color: t.muted, fontSize: 11, marginTop: 2, minHeight: 14 }}>
                {selected ? `${pctLabel(selected.pct)} do total` : `${slices.length} categoria${slices.length > 1 ? "s" : ""}`}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {slices.map((s, i) => {
        const active = sel === i;
        return (
          <Pressable
            key={s.label}
            onPress={() => toggle(i)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${s.label}, ${pctLabel(s.pct)}, ${money(s.value)}`}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              paddingVertical: 9,
              paddingHorizontal: 10,
              borderRadius: 10,
              backgroundColor: active ? t.cardAlt : "transparent",
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <View
              style={{
                width: 10,
                height: 10,
                borderRadius: 3,
                backgroundColor: s.color,
                marginRight: 10,
              }}
            />
            <Text
              numberOfLines={1}
              style={{ flex: 1, color: t.text, fontSize: 13, fontWeight: active ? "800" : "600" }}
            >
              {s.label}
            </Text>
            <Text style={[{ color: t.muted, fontSize: 12, fontWeight: "700", marginRight: 10 }, tabular]}>
              {pctLabel(s.pct)}
            </Text>
            <Text
              style={[
                { color: t.text, fontSize: 13, fontWeight: "700", minWidth: 84, textAlign: "right" },
                tabular,
              ]}
            >
              {money(s.value)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
 * Gráfico de COLUNAS — projeção de parcelas (mês atual + meses futuros)
 * ──────────────────────────────────────────────────────────────────────────── */

export type ProjectionBar = { key: string; label: string; total: number };

export function ProjectionChart({ t, data }: { t: Theme; data: ProjectionBar[] }) {
  const [width, onLayout] = useMeasuredWidth();
  const H = 196;
  const padL = 38;
  const padR = 6;
  const padT = 16;
  const padB = 26;
  const n = data.length;
  const color = t.chartOut[0];

  const range = niceRange(0, Math.max(0, ...data.map((d) => d.total)));
  const ticks = tickValues(range);
  const plotW = Math.max(0, width - padL - padR);
  const plotH = H - padT - padB;
  const yOf = (v: number) => padT + plotH - ((v - range.min) / (range.max - range.min)) * plotH;
  const baseY = yOf(0);
  const slot = n > 0 ? plotW / n : 0;
  const barW = Math.max(8, Math.min(30, slot * 0.6));
  const showValues = n <= 6;
  const labelEvery = n > 8 ? 2 : 1;

  const a11y =
    "Gráfico de colunas da projeção de parcelas. " +
    data.map((d, i) => `${d.label}${i === 0 ? " (mês atual)" : ""}: ${money(d.total)}.`).join(" ");

  return (
    <View onLayout={onLayout} accessible accessibilityRole="image" accessibilityLabel={a11y}>
      <View style={{ height: H }}>
        {width > 0 && n > 0 && (
          <Svg width={width} height={H}>
            {ticks.map((v) => (
              <React.Fragment key={`g-${v}`}>
                <Line x1={padL} x2={width - padR} y1={yOf(v)} y2={yOf(v)} stroke={t.grid} strokeWidth={v === 0 ? 1.5 : 1} />
                <SvgText x={padL - 8} y={yOf(v) + 3.5} fontSize={10} fill={t.muted} textAnchor="end">
                  {compactMoney(v)}
                </SvgText>
              </React.Fragment>
            ))}
            {data.map((d, i) => {
              const cx = padL + slot * (i + 0.5);
              const isNow = i === 0;
              const h = d.total > 0 ? Math.max(2, baseY - yOf(d.total)) : 0;
              const top = baseY - h;
              return (
                <React.Fragment key={d.key}>
                  {h > 0 && (
                    <Path
                      d={roundedTopBarPath(cx - barW / 2, top, barW, h, 5)}
                      fill={color}
                      opacity={isNow ? 1 : 0.55}
                    />
                  )}
                  {showValues && h > 0 && (
                    <SvgText x={cx} y={top - 5} fontSize={10} fontWeight="700" fill={t.expense} textAnchor="middle">
                      {compactMoney(d.total)}
                    </SvgText>
                  )}
                  {i % labelEvery === 0 && (
                    <SvgText
                      x={cx}
                      y={H - 8}
                      fontSize={11}
                      fontWeight={isNow ? "800" : "600"}
                      fill={isNow ? t.text : t.muted}
                      textAnchor="middle"
                    >
                      {d.label}
                    </SvgText>
                  )}
                </React.Fragment>
              );
            })}
          </Svg>
        )}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 18, marginTop: 6 }}>
        <LegendDot t={t} color={color} label="Mês atual" />
        <LegendDot t={t} color={alpha(color, 0.55)} label="Projeção" />
      </View>
    </View>
  );
}
