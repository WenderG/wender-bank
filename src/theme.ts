import { useColorScheme, type ViewStyle } from "react-native";

/** Cores da marca (iguais nos dois temas). */
export const palette = {
  navy900: "#0A1628",
  navy800: "#0F1F35",
  navy700: "#152A45",
  gold: "#D4AF37",
  mint: "#2DD4A8",
} as const;

export const radius = { sm: 10, md: 14, lg: 18, xl: 24 } as const;

/**
 * Tokens de design. Os pares texto/fundo foram escolhidos para ter contraste
 * WCAG AA (≥ 4,5:1) em ambos os temas — o verde/vermelho "vivos" só são usados
 * como texto no tema escuro; no claro usamos versões mais fechadas.
 */
export function useTheme() {
  const dark = useColorScheme() === "dark";
  return {
    dark,
    // superfícies
    bg: dark ? "#0B1220" : "#F3F6FA",
    card: dark ? "#152033" : "#FFFFFF",
    cardAlt: dark ? "#0F1A2B" : "#F1F4F8",
    border: dark ? "#243247" : "#E3E9F0",
    grid: dark ? "#25344A" : "#E6ECF3",
    header: palette.navy900,
    tabBg: dark ? "#0E1726" : "#FFFFFF",
    // texto
    text: dark ? "#E8EEF7" : "#16263A",
    muted: dark ? "#93A3B8" : "#5B6B80",
    // semântica financeira
    income: dark ? "#2DD4A8" : "#087A5B",
    expense: dark ? "#F07878" : "#C73737",
    // marca / ação
    accent: palette.mint,
    onAccent: palette.navy900,
    // avisos
    warnBg: dark ? "#2A2114" : "#FFF8E6",
    warnBorder: palette.gold,
    warnInk: dark ? "#E6C566" : "#7A5B00",
    // gráficos
    chartIn: ["#2DD4A8", "#38BDF8", "#5B8DEF", "#A78BFA", "#F2B94B", "#F472B6"],
    chartOut: ["#F07878", "#F2B94B", "#A78BFA", "#F472B6", "#5B8DEF", "#38BDF8"],
    chartOther: "#94A3B8",
  };
}

export type Theme = ReturnType<typeof useTheme>;

/** Sombra suave no tema claro; no escuro a borda do card já separa as camadas. */
export function cardShadow(t: Theme): ViewStyle {
  return t.dark
    ? {}
    : {
        shadowColor: "#0A1628",
        shadowOpacity: 0.07,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 5 },
        elevation: 2,
      };
}

/** Aplica transparência a uma cor #RRGGBB → #RRGGBBAA. */
export const alpha = (hex: string, a: number) =>
  hex + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, "0");

/** Números alinhados (tabulares) para valores em R$. */
export const tabular = { fontVariant: ["tabular-nums" as const] };
