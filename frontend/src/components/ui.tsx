// Shared UI primitives for Stride42
import React from "react";
import { Pressable, Text, View, StyleSheet, ActivityIndicator, ViewStyle, TextStyle, StyleProp } from "react-native";
import { colors, radius, spacing, typography } from "@/src/theme";

interface BtnProps {
  title: string;
  onPress?: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  icon?: React.ReactNode;
}

export function Button({ title, onPress, variant = "primary", loading, disabled, fullWidth, style, testID, icon }: BtnProps) {
  const bg =
    variant === "primary" ? colors.orange :
    variant === "secondary" ? colors.surfaceHi :
    variant === "danger" ? colors.danger :
    "transparent";
  const fg = variant === "ghost" ? colors.text : colors.text;
  const border = variant === "ghost" ? colors.border : "transparent";

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg, borderColor: border, borderWidth: 1, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
        fullWidth && { width: "100%" },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {icon}
          <Text style={[styles.btnText, { color: fg }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function Card({ children, style, testID }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  return (
    <View testID={testID} style={[styles.card, style]}>
      {children}
    </View>
  );
}

export function H1({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[typography.h1, { color: colors.text }, style]}>{children}</Text>;
}
export function H2({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[typography.h2, { color: colors.text }, style]}>{children}</Text>;
}
export function H3({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[typography.h3, { color: colors.text }, style]}>{children}</Text>;
}
export function Body({ children, style, color }: { children: React.ReactNode; style?: StyleProp<TextStyle>; color?: string }) {
  return <Text style={[typography.body, { color: color ?? colors.text }, style]}>{children}</Text>;
}
export function Muted({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[typography.body, { color: colors.textMuted }, style]}>{children}</Text>;
}
export function Caption({ children, style, color }: { children: React.ReactNode; style?: StyleProp<TextStyle>; color?: string }) {
  return <Text style={[typography.caption, { color: color ?? colors.textMuted }, style]}>{children}</Text>;
}
export function Micro({ children, style, color }: { children: React.ReactNode; style?: StyleProp<TextStyle>; color?: string }) {
  return <Text style={[typography.micro, { color: color ?? colors.textMuted, textTransform: "uppercase" }, style]}>{children}</Text>;
}

export function Chip({ label, active, onPress, testID }: { label: string; active?: boolean; onPress?: () => void; testID?: string }) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      style={[
        styles.chip,
        active && { backgroundColor: colors.orangeDim, borderColor: colors.orange },
      ]}
    >
      <Text style={[styles.chipText, active && { color: colors.orangeBright }]}>{label}</Text>
    </Pressable>
  );
}

export function ProgressRing({ progress, size = 80, stroke = 8, color = colors.orange, children }: {
  progress: number;
  size?: number;
  stroke?: number;
  color?: string;
  children?: React.ReactNode;
}) {
  // Lightweight: use circular bg + arc via View borderRadius. For true ring use SVG.
  const pct = Math.max(0, Math.min(1, progress));
  return (
    <View style={{ width: size, height: size, justifyContent: "center", alignItems: "center" }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: stroke,
          borderColor: colors.surfaceHi,
          position: "absolute",
        }}
      />
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: stroke,
          borderColor: "transparent",
          borderTopColor: color,
          borderRightColor: pct > 0.25 ? color : "transparent",
          borderBottomColor: pct > 0.5 ? color : "transparent",
          borderLeftColor: pct > 0.75 ? color : "transparent",
          transform: [{ rotate: `${pct * 360 - 90}deg` }],
          position: "absolute",
        }}
      />
      <View style={{ alignItems: "center", justifyContent: "center" }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  btn: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  btnText: { ...typography.bodyBold, fontWeight: "700" },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    flexShrink: 0,
    height: 36,
    justifyContent: "center",
  },
  chipText: { ...typography.caption, color: colors.textMuted, fontWeight: "600" },
});
