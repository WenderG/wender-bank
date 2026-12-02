import React, { useEffect, useRef } from "react";
import { Image, Pressable, ScrollView, StatusBar, Text, View, type ScrollViewInstance } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop, Text as SvgText } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "./icons";
import { palette, type Theme } from "./theme";
import type { Tab } from "./types";

const TABS: { key: Tab; label: string; icon: IconName }[] = [
  { key: "home", label: "Início", icon: "home" },
  { key: "invoice", label: "Fatura", icon: "receipt" },
  { key: "add", label: "Lançar", icon: "plusCircle" },
  { key: "analysis", label: "Análise", icon: "barChart" },
];

export function Shell({
  t,
  tab,
  onTab,
  monthText,
  children,
}: {
  t: Theme;
  tab: Tab;
  onTab: (tab: Tab) => void;
  monthText: string;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);

  // Ao trocar de aba, volta ao topo (antes mantinha a rolagem da aba anterior).
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [tab]);

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar barStyle="light-content" />

      <View
        style={{
          backgroundColor: t.header,
          borderBottomLeftRadius: 26,
          borderBottomRightRadius: 26,
          overflow: "hidden",
        }}
      >
        <Svg width="100%" height="100%" preserveAspectRatio="none" style={{ position: "absolute", left: 0, top: 0 }}>
          <Defs>
            <LinearGradient id="hdrBg" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#10243F" />
              <Stop offset="0.6" stopColor={palette.navy900} />
              <Stop offset="1" stopColor="#08111F" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#hdrBg)" />
        </Svg>

        <View
          style={{
            paddingTop: insets.top + 14,
            paddingBottom: 20,
            paddingHorizontal: 20,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 13 }}>
            <View
              style={{
                width: 50,
                height: 50,
                borderRadius: 25,
                padding: 2,
                backgroundColor: "#C9A22E",
                shadowColor: palette.gold,
                shadowOpacity: 0.3,
                shadowRadius: 10,
                shadowOffset: { width: 0, height: 4 },
                elevation: 4,
              }}
            >
              <Image
                source={require("../assets/logo.png")}
                accessibilityLabel="WenLux Financial"
                style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: palette.navy900 }}
              />
            </View>
            <View>
              <Svg width={150} height={26}>
                <Defs>
                  <LinearGradient id="goldText" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor="#F6E08A" />
                    <Stop offset="0.55" stopColor={palette.gold} />
                    <Stop offset="1" stopColor="#AE8A22" />
                  </LinearGradient>
                </Defs>
                <SvgText x={0} y={21} fontSize={22} fontWeight="900" letterSpacing={2.4} fill="url(#goldText)">
                  WENLUX
                </SvgText>
              </Svg>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 }}>
                <View style={{ width: 14, height: 1, backgroundColor: palette.gold, opacity: 0.8 }} />
                <Text style={{ color: palette.gold, opacity: 0.9, fontSize: 10, fontWeight: "700", letterSpacing: 4 }}>
                  FINANCIAL
                </Text>
              </View>
            </View>
          </View>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 7,
              backgroundColor: "rgba(255,255,255,0.07)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.08)",
              borderRadius: 999,
              paddingHorizontal: 12,
              paddingVertical: 6,
            }}
          >
            <Icon name="calendar" size={13} color="#AAB8C8" />
            <Text style={{ color: "#C9D5E2", fontSize: 12, fontWeight: "600" }}>{monthText}</Text>
          </View>
        </View>

        <View style={{ height: 1, marginHorizontal: 30 }}>
          <Svg width="100%" height={1}>
            <Defs>
              <LinearGradient id="hdrLine" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={palette.gold} stopOpacity={0} />
                <Stop offset="0.5" stopColor={palette.gold} stopOpacity={0.55} />
                <Stop offset="1" stopColor={palette.gold} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="1" fill="url(#hdrLine)" />
          </Svg>
        </View>
      </View>

      <ScrollView
        ref={scroll}
        contentContainerStyle={{ padding: 16, paddingBottom: 28 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>

      <View
        style={{
          flexDirection: "row",
          backgroundColor: t.tabBg,
          borderTopWidth: 1,
          borderColor: t.border,
          paddingTop: 8,
          paddingBottom: Math.max(insets.bottom, 10),
          paddingHorizontal: 8,
        }}
      >
        {TABS.map((it) => {
          const active = tab === it.key;
          const color = active ? t.income : t.muted;
          return (
            <Pressable
              key={it.key}
              onPress={() => onTab(it.key)}
              accessibilityRole="tab"
              accessibilityLabel={it.label}
              accessibilityState={{ selected: active }}
              style={({ pressed }) => ({
                flex: 1,
                alignItems: "center",
                paddingVertical: 6,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <View
                style={{
                  position: "absolute",
                  top: -9,
                  width: 28,
                  height: 3,
                  borderRadius: 2,
                  backgroundColor: active ? t.accent : "transparent",
                }}
              />
              <Icon name={it.icon} size={23} color={color} strokeWidth={active ? 2.3 : 1.9} />
              <Text style={{ color, fontSize: 11, fontWeight: active ? "800" : "600", marginTop: 3 }}>
                {it.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
