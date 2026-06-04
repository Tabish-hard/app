// Race Day Countdown — flagship engagement widget.
// Shows days to race, urgency tier, training adequacy.
import React from "react";
import { View, StyleSheet, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing, radius, typography } from "@/src/theme";
import { Card, H2, Body, Caption, Micro } from "./ui";

interface Props {
  targetRaceDate?: string;
  goalRace?: "half" | "full";
  longestRunKm: number;
  weeklyMileageKm: number;
}

export function RaceCountdown({ targetRaceDate, goalRace, longestRunKm, weeklyMileageKm }: Props) {
  if (!targetRaceDate) {
    return (
      <Card style={styles.noDate}>
        <Ionicons name="calendar-outline" size={22} color={colors.textMuted} />
        <Body style={{ flex: 1, color: colors.textMuted }}>Set a target race date to unlock countdown</Body>
      </Card>
    );
  }

  const target = new Date(targetRaceDate);
  if (isNaN(target.getTime())) return null;

  const now = new Date();
  const ms = target.getTime() - now.getTime();
  const days = Math.ceil(ms / (1000 * 60 * 60 * 24));
  const targetKm = goalRace === "full" ? 42.195 : 21.1;
  const targetWeekly = targetKm * 1.5;

  // Urgency tier
  let tier: { color: string; label: string; msg: string };
  if (days < 0) {
    tier = { color: colors.success, label: "RACE COMPLETE", msg: "You did it. Time to celebrate." };
  } else if (days <= 7) {
    tier = { color: colors.danger, label: "RACE WEEK", msg: "Taper. Trust your training. Sleep well." };
  } else if (days <= 28) {
    tier = { color: colors.warning, label: "FINAL PUSH", msg: "Peak weeks. Stay healthy, hit your long runs." };
  } else if (days <= 84) {
    tier = { color: colors.orange, label: "BUILD PHASE", msg: "Stack consistent weeks. Build your base." };
  } else {
    tier = { color: colors.info, label: "EARLY DAYS", msg: "Plenty of time. Focus on the habit." };
  }

  // Training adequacy check
  const longRatio = longestRunKm / targetKm;
  const weekRatio = weeklyMileageKm / targetWeekly;
  let warning: string | null = null;
  if (days > 0 && days <= 14 && longRatio < 0.7) {
    warning = `Longest run is only ${longestRunKm.toFixed(1)}km — race is ${targetKm}km.`;
  } else if (days > 0 && days <= 28 && weekRatio < 0.4) {
    warning = `Weekly mileage low for the timeline. Coach Stride can adapt your plan.`;
  }

  return (
    <Card style={[styles.card, { borderColor: tier.color }]} testID="race-countdown-card">
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Micro color={tier.color}>{tier.label}</Micro>
          <Body style={{ marginTop: 2, color: colors.textMuted }}>
            {goalRace === "full" ? "Marathon" : "Half Marathon"} · {target.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
          </Body>
        </View>
        <View style={[styles.daysBubble, { backgroundColor: tier.color + "22", borderColor: tier.color }]}>
          <Text style={[styles.daysNumber, { color: tier.color }]}>{Math.max(0, days)}</Text>
          <Text style={[styles.daysLabel, { color: tier.color }]}>{days === 1 ? "DAY" : "DAYS"}</Text>
        </View>
      </View>
      <Caption style={{ marginTop: spacing.sm, color: colors.text, lineHeight: 20 }}>{tier.msg}</Caption>
      {warning && (
        <View style={styles.warning}>
          <Ionicons name="warning-outline" size={14} color={colors.warning} />
          <Caption color={colors.warning} style={{ flex: 1 }}>{warning}</Caption>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 2 },
  noDate: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  daysBubble: {
    minWidth: 80, paddingVertical: 8, paddingHorizontal: 14,
    borderRadius: radius.md, borderWidth: 2, alignItems: "center",
  },
  daysNumber: { fontSize: 30, fontWeight: "900", lineHeight: 34 },
  daysLabel: { fontSize: 10, fontWeight: "800", letterSpacing: 1, marginTop: 2 },
  warning: {
    flexDirection: "row", gap: 6, alignItems: "center",
    marginTop: spacing.sm, padding: spacing.sm,
    backgroundColor: colors.surfaceHi, borderRadius: radius.sm,
  },
});
