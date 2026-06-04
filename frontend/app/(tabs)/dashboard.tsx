// Dashboard — Today's overview, progress, race readiness
import React, { useMemo } from "react";
import { View, StyleSheet, ScrollView, RefreshControl, Pressable, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { colors, spacing, radius, typography } from "@/src/theme";
import { Card, H1, H2, H3, Body, Caption, Muted, Micro, ProgressRing, Button } from "@/src/components/ui";
import { useAuth } from "@/src/context/AuthContext";
import { useAppData, getBadgeMeta } from "@/src/context/AppDataContext";
import { formatPace, formatDuration, todayISO, computeReadiness } from "@/src/lib/utils";

export default function Dashboard() {
  const router = useRouter();
  const { profile, supabaseEnabled } = useAuth();
  const { plan, runs, achievements, streak, injuries } = useAppData();

  const today = todayISO();

  const todayWorkout = useMemo(() => {
    if (!plan) return null;
    const currentWeek = plan.weeks?.[(plan.current_week ?? 1) - 1];
    if (!currentWeek) return null;
    const day = new Date().toLocaleDateString("en-US", { weekday: "long" }).toLowerCase();
    return currentWeek.workouts.find((w) => w.day.toLowerCase() === day) ?? null;
  }, [plan]);

  const weeklyMileage = useMemo(() => {
    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay());
    const ws = weekStart.toISOString().slice(0, 10);
    return runs
      .filter((r) => r.run_date >= ws)
      .reduce((s, r) => s + (r.distance_km || 0), 0);
  }, [runs]);

  const longestRecent = useMemo(() => {
    const recent = runs.slice(0, 15);
    return recent.length ? Math.max(...recent.map((r) => r.distance_km)) : 0;
  }, [runs]);

  const targetRaceKm = plan?.goal_race === "full" ? 42.195 : 21.1;
  const avgRecovery = useMemo(() => {
    const rs = runs.slice(0, 7).map((r) => r.recovery_status).filter((v): v is number => typeof v === "number");
    if (!rs.length) return undefined;
    return rs.reduce((a, b) => a + b, 0) / rs.length;
  }, [runs]);

  const readiness = computeReadiness({
    weeklyMileage,
    targetMileage: targetRaceKm * 1.5,
    longestRecentKm: longestRecent,
    targetRaceKm,
    avgRecovery,
    hasInjury: injuries.length > 0,
  });

  const planProgress = plan ? ((plan.current_week ?? 1) - 1) / plan.total_weeks : 0;

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.headerRow}>
          <View>
            <Caption color={colors.textMuted}>{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</Caption>
            <H1 style={{ marginTop: 2 }}>Hey {profile?.name?.split(" ")[0] ?? "runner"} 👋</H1>
          </View>
          <View style={styles.streak}>
            <Ionicons name="flame" size={18} color={colors.orange} />
            <Text style={{ color: colors.orange, fontWeight: "800" }}>{streak}</Text>
          </View>
        </View>

        {!supabaseEnabled && (
          <View style={styles.demoBanner}>
            <Ionicons name="cloud-offline-outline" size={14} color={colors.warning} />
            <Caption color={colors.warning} style={{ flex: 1 }}>
              Demo mode — data stored locally. Add Supabase keys to sync.
            </Caption>
          </View>
        )}

        {/* Today's workout */}
        <H3 style={styles.sectionLabel}>TODAY</H3>
        <Card testID="today-workout-card">
          {todayWorkout ? (
            <View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View style={styles.workoutBadge(todayWorkout.type)}>
                  <Text style={styles.workoutBadgeText}>{todayWorkout.type.toUpperCase()}</Text>
                </View>
                {todayWorkout.distance_km && <Caption>{todayWorkout.distance_km} km</Caption>}
              </View>
              <H2 style={{ marginTop: spacing.sm }}>{todayWorkout.description}</H2>
              {todayWorkout.pace_target && <Caption style={{ marginTop: 4 }}>Target pace: {todayWorkout.pace_target}</Caption>}
              {todayWorkout.type !== "rest" && (
                <Button
                  title="Log this run"
                  onPress={() => router.push("/(tabs)/log")}
                  style={{ marginTop: spacing.md }}
                  testID="today-log-cta"
                />
              )}
            </View>
          ) : (
            <View style={{ alignItems: "center", paddingVertical: spacing.md }}>
              <Ionicons name="bed-outline" size={32} color={colors.textMuted} />
              <H3 style={{ marginTop: spacing.sm }}>Rest day</H3>
              <Caption style={{ marginTop: 4 }}>{plan ? "Recovery is part of the plan." : "Generate a plan to see today's workout."}</Caption>
              {!plan && (
                <Button title="Build my plan" onPress={() => router.push("/(tabs)/training")} style={{ marginTop: spacing.md }} testID="dash-build-plan" />
              )}
            </View>
          )}
        </Card>

        {/* Race readiness ring */}
        <H3 style={styles.sectionLabel}>RACE READINESS</H3>
        <Card>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.lg }}>
            <ProgressRing progress={readiness / 100} size={100} stroke={10}>
              <Text style={{ color: colors.text, fontSize: 24, fontWeight: "900" }}>{readiness}</Text>
              <Caption color={colors.textMuted}>SCORE</Caption>
            </ProgressRing>
            <View style={{ flex: 1, gap: 6 }}>
              <Body style={{ fontWeight: "700" }}>{readiness >= 80 ? "Race ready" : readiness >= 50 ? "Building strong" : "Getting started"}</Body>
              <Caption style={{ lineHeight: 18 }}>
                Based on weekly mileage, longest run, recovery, and {injuries.length ? "active injuries" : "no current injuries"}.
              </Caption>
            </View>
          </View>
        </Card>

        {/* Stats row */}
        <View style={styles.statsRow}>
          <StatCard label="WEEK" value={`${weeklyMileage.toFixed(1)} km`} icon="trending-up" />
          <StatCard label="LONGEST" value={`${longestRecent.toFixed(1)} km`} icon="ribbon-outline" />
          <StatCard label="RUNS" value={runs.length.toString()} icon="footsteps-outline" />
        </View>

        {/* Plan progress */}
        {plan && (
          <>
            <H3 style={styles.sectionLabel}>PLAN PROGRESS</H3>
            <Card>
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: spacing.sm }}>
                <Body style={{ fontWeight: "700" }}>Week {plan.current_week ?? 1} of {plan.total_weeks}</Body>
                <Caption>{Math.round(planProgress * 100)}%</Caption>
              </View>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${planProgress * 100}%` }]} />
              </View>
              <Caption style={{ marginTop: spacing.sm }}>
                {plan.weeks?.[(plan.current_week ?? 1) - 1]?.focus ?? "Train smart."}
              </Caption>
            </Card>
          </>
        )}

        {/* Recent runs */}
        {runs.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <H3 style={{ color: colors.textMuted, ...typography.micro, letterSpacing: 1 }}>RECENT RUNS</H3>
              <Pressable onPress={() => router.push("/(tabs)/log")}>
                <Caption color={colors.orange}>See all</Caption>
              </Pressable>
            </View>
            <View style={{ gap: spacing.sm }}>
              {runs.slice(0, 3).map((r) => (
                <Card key={r.id} style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
                  <View style={styles.runIcon}>
                    <Ionicons name="footsteps" size={18} color={colors.orange} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Body style={{ fontWeight: "700" }}>{r.distance_km.toFixed(2)} km</Body>
                    <Caption>{formatDuration(r.duration_seconds)} · {formatPace(r.pace_min_per_km ? r.pace_min_per_km * 60 : undefined)}</Caption>
                  </View>
                  <Caption color={colors.textDim}>{r.run_date.slice(5)}</Caption>
                </Card>
              ))}
            </View>
          </>
        )}

        {/* Achievements preview */}
        {achievements.length > 0 && (
          <>
            <H3 style={styles.sectionLabel}>BADGES EARNED</H3>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
              {achievements.map((code) => {
                const meta = getBadgeMeta(code);
                if (!meta) return null;
                return (
                  <View key={code} style={styles.badge}>
                    <Ionicons name="medal" size={22} color={colors.orange} />
                    <Caption style={{ marginTop: 6, color: colors.text, fontWeight: "700", textAlign: "center" }}>{meta.title}</Caption>
                  </View>
                );
              })}
            </ScrollView>
          </>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function StatCard({ label, value, icon }: { label: string; value: string; icon: any }) {
  return (
    <Card style={{ flex: 1, padding: spacing.sm + 2 }}>
      <Ionicons name={icon} size={18} color={colors.orange} />
      <Caption color={colors.textMuted} style={{ marginTop: spacing.sm, ...typography.micro }}>{label}</Caption>
      <Body style={{ fontWeight: "800", marginTop: 2 }}>{value}</Body>
    </Card>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 80 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: spacing.md },
  streak: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.orangeDim, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  demoBanner: { flexDirection: "row", gap: 8, alignItems: "center", padding: spacing.sm + 2, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.warning + "33", marginBottom: spacing.md },
  sectionLabel: { color: colors.textMuted, ...typography.micro, letterSpacing: 1, marginTop: spacing.lg, marginBottom: spacing.sm },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: spacing.lg, marginBottom: spacing.sm },
  workoutBadge: (type: string) => ({
    backgroundColor:
      type === "long" ? colors.orange :
      type === "tempo" ? colors.warning :
      type === "interval" ? colors.danger :
      type === "rest" ? colors.surfaceHi :
      colors.success,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999,
  }),
  workoutBadgeText: { color: "#fff", fontSize: 11, fontWeight: "800", letterSpacing: 0.5 },
  statsRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  progressTrack: { height: 8, backgroundColor: colors.surfaceHi, borderRadius: 4, overflow: "hidden" },
  progressFill: { height: 8, backgroundColor: colors.orange },
  runIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.orangeDim, alignItems: "center", justifyContent: "center" },
  badge: { width: 90, height: 90, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center", padding: spacing.sm },
});
