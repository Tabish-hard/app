// Dashboard — Today's Coach Brief, 4-pillar readiness, race predictor, injury risk, weekly report
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, StyleSheet, ScrollView, Pressable, Text, ActivityIndicator, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { colors, spacing, radius, typography } from "@/src/theme";
import { Card, H1, H2, H3, Body, Caption, Muted, Micro, ProgressRing, Button } from "@/src/components/ui";
import { useAuth } from "@/src/context/AuthContext";
import { useAppData, getBadgeMeta } from "@/src/context/AppDataContext";
import {
  formatPace, formatDuration, weeklyMileageKm, computeReadinessBreakdown,
  computeInjuryRisk, predictRaces, buildWeeklyReport,
} from "@/src/lib/utils";
import { api } from "@/src/lib/api";
import { RaceCountdown } from "@/src/components/RaceCountdown";
import { storage } from "@/src/utils/storage";
import { StorageKeys } from "@/src/lib/storage-keys";
import { deriveLiveProfile } from "@/src/lib/utils";

export default function Dashboard() {
  const router = useRouter();
  const { profile, supabaseEnabled } = useAuth();
  const { plan, runs, achievements, streak, injuries } = useAppData();
  const [brief, setBrief] = useState<string | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Live profile reflects what the runner has actually logged.
  const liveProfile = useMemo(
    () => (profile ? deriveLiveProfile(profile, runs) : null),
    [profile, runs]
  );

  const todayWorkout = useMemo(() => {
    if (!plan) return null;
    const currentWeek = plan.weeks?.[(plan.current_week ?? 1) - 1];
    if (!currentWeek) return null;
    const day = new Date().toLocaleDateString("en-US", { weekday: "long" }).toLowerCase();
    return currentWeek.workouts.find((w) => w.day.toLowerCase() === day) ?? null;
  }, [plan]);

  const weeklyMileage = useMemo(() => weeklyMileageKm(runs), [runs]);
  const targetRaceKm = plan?.goal_race === "full" ? 42.195 : 21.1;
  const breakdown = useMemo(
    () => computeReadinessBreakdown({ runs, targetRaceKm, hasActiveInjuries: injuries.length > 0 }),
    [runs, targetRaceKm, injuries]
  );
  const risk = useMemo(
    () => computeInjuryRisk({ runs, hasActiveInjuries: injuries.length > 0 }),
    [runs, injuries]
  );
  const predictions = useMemo(() => predictRaces(runs), [runs]);
  const report = useMemo(() => buildWeeklyReport(runs), [runs]);
  const planProgress = plan ? ((plan.current_week ?? 1) - 1) / plan.total_weeks : 0;

  // Fetch Coach Brief — cached per day in AsyncStorage to avoid LLM cost bombs.
  const loadBrief = useCallback(async (force = false) => {
    if (!profile?.onboarded || !plan || !liveProfile) return;
    const cacheKey = `${profile.id ?? "anon"}-${new Date().toISOString().slice(0, 10)}`;
    if (!force) {
      const cached = await storage.getItem<any>(StorageKeys.COACH_BRIEF_CACHE, null);
      if (cached && cached.key === cacheKey && cached.brief) {
        setBrief(cached.brief);
        return;
      }
    }
    setBriefLoading(true);
    try {
      const r = await api.coachBrief({
        profile: liveProfile,
        todays_workout: todayWorkout || undefined,
        recovery_status: runs[0]?.recovery_status,
        injury_risk_level: risk.level,
        recent_runs: runs.slice(0, 5),
        current_week: plan.current_week ?? 1,
        total_weeks: plan.total_weeks,
        streak_days: streak,
      });
      setBrief(r.brief);
      await storage.setItem(StorageKeys.COACH_BRIEF_CACHE, { key: cacheKey, brief: r.brief } as any);
    } catch {
      setBrief(null);
    } finally {
      setBriefLoading(false);
    }
  }, [profile, liveProfile, plan, todayWorkout, runs, risk.level, streak]);

  useEffect(() => {
    loadBrief();
  }, [loadBrief]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadBrief(true);
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.orange} />}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View>
            <Caption color={colors.textMuted}>{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</Caption>
            <H1 style={{ marginTop: 2 }}>Hey {profile?.name?.split(" ")[0] ?? "runner"}</H1>
          </View>
          <View style={styles.streak}>
            <Ionicons name="flame" size={18} color={colors.orange} />
            <Text style={{ color: colors.orange, fontWeight: "800" }}>{streak}</Text>
          </View>
        </View>

        {!supabaseEnabled && (
          <View style={styles.demoBanner}>
            <Ionicons name="cloud-offline-outline" size={14} color={colors.warning} />
            <Caption color={colors.warning} style={{ flex: 1 }}>Demo mode — data stored locally. Add Supabase keys to sync.</Caption>
          </View>
        )}

        {/* TODAY'S COACH BRIEF */}
        <H3 style={styles.sectionLabel}>TODAY'S COACH BRIEF</H3>
        <Card testID="coach-brief-card">
          <View style={styles.briefHeader}>
            <View style={styles.coachDot} />
            <Caption color={colors.orange} style={{ ...typography.micro, letterSpacing: 1 }}>COACH STRIDE</Caption>
          </View>
          {briefLoading ? (
            <View style={{ flexDirection: "row", gap: 8, alignItems: "center", marginTop: spacing.sm }}>
              <ActivityIndicator size="small" color={colors.orange} />
              <Caption>Preparing your brief…</Caption>
            </View>
          ) : brief ? (
            <Body style={{ marginTop: spacing.sm, lineHeight: 22 }}>{brief}</Body>
          ) : (
            <Body style={{ marginTop: spacing.sm, color: colors.textMuted }}>
              {plan
                ? "Your plan is ready. Open the Plan tab to see this week."
                : "Generate a training plan to see your daily brief."}
            </Body>
          )}
        </Card>

        {/* Today's workout quick action */}
        {todayWorkout && todayWorkout.type !== "rest" && (
          <Pressable onPress={() => router.push("/(tabs)/log")} testID="today-log-cta">
            <Card style={styles.todayCta}>
              <View style={{ flex: 1 }}>
                <Caption color={colors.orange} style={{ ...typography.micro, letterSpacing: 1 }}>TODAY</Caption>
                <Body style={{ fontWeight: "700", marginTop: 2 }}>{todayWorkout.description}</Body>
                <Caption style={{ marginTop: 2 }}>
                  {todayWorkout.distance_km ? `${todayWorkout.distance_km}km` : ""}{" "}
                  {todayWorkout.pace_target ? `· ${todayWorkout.pace_target}` : ""}
                </Caption>
              </View>
              <View style={styles.logBubble}>
                <Ionicons name="play" size={20} color="#fff" />
              </View>
            </Card>
          </Pressable>
        )}

        {/* RACE DAY COUNTDOWN */}
        {profile?.target_race_date && (
          <>
            <H3 style={styles.sectionLabel}>RACE DAY</H3>
            <RaceCountdown
              targetRaceDate={profile.target_race_date}
              goalRace={profile.goal_race}
              longestRunKm={runs.length ? Math.max(...runs.map((r) => r.distance_km)) : 0}
              weeklyMileageKm={weeklyMileage}
            />
          </>
        )}

        {/* RACE READINESS — 4 PILLARS */}
        <H3 style={styles.sectionLabel}>RACE READINESS</H3>
        <Card>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.lg, marginBottom: spacing.md }}>
            <ProgressRing progress={breakdown.overall / 100} size={90} stroke={9}>
              <Text style={{ color: colors.text, fontSize: 22, fontWeight: "900" }}>{breakdown.overall}</Text>
              <Caption color={colors.textMuted} style={{ ...typography.micro }}>OVERALL</Caption>
            </ProgressRing>
            <View style={{ flex: 1 }}>
              <Body style={{ fontWeight: "700" }}>
                {breakdown.overall >= 80 ? "Race ready 🔥" : breakdown.overall >= 60 ? "Building strong" : breakdown.overall >= 30 ? "Getting there" : "Just starting"}
              </Body>
              <Caption style={{ marginTop: 4, lineHeight: 18 }}>
                {breakdown.overall >= 60
                  ? "Your training shows solid progress toward race day."
                  : "Stack consistent weeks to build your base."}
              </Caption>
            </View>
          </View>
          <View style={{ gap: spacing.sm + 2 }}>
            <Pillar label="Consistency" value={breakdown.consistency} icon="calendar-outline" />
            <Pillar label="Endurance" value={breakdown.endurance} icon="trending-up-outline" />
            <Pillar label="Recovery" value={breakdown.recovery} icon="moon-outline" />
            <Pillar label="Injury Resilience" value={breakdown.injuryRisk} icon="shield-checkmark-outline" />
          </View>
        </Card>

        {/* INJURY RISK */}
        <H3 style={styles.sectionLabel}>INJURY RISK</H3>
        <Card>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <View>
              <Caption color={colors.textMuted} style={{ ...typography.micro }}>CURRENT</Caption>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 }}>
                <View style={[styles.riskDot, { backgroundColor: risk.level === "high" ? colors.danger : risk.level === "moderate" ? colors.warning : colors.success }]} />
                <H2 style={{ color: risk.level === "high" ? colors.danger : risk.level === "moderate" ? colors.warning : colors.success }}>
                  {risk.level.toUpperCase()}
                </H2>
              </View>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Caption color={colors.textMuted}>RISK SCORE</Caption>
              <Body style={{ fontWeight: "800", fontSize: 22, marginTop: 2 }}>{risk.score}/100</Body>
            </View>
          </View>
          {risk.factors.length > 0 && (
            <View style={{ marginTop: spacing.md, gap: 6 }}>
              {risk.factors.slice(0, 4).map((f, i) => (
                <View key={i} style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
                  <View style={[styles.factorDot, {
                    backgroundColor: f.severity === "alert" ? colors.danger : f.severity === "watch" ? colors.warning : colors.success,
                  }]} />
                  <View style={{ flex: 1 }}>
                    <Caption style={{ color: colors.text, fontWeight: "700" }}>{f.label}</Caption>
                    <Caption color={colors.textMuted}>{f.detail}</Caption>
                  </View>
                </View>
              ))}
            </View>
          )}
          {risk.recommendations.length > 0 && (
            <View style={{ marginTop: spacing.md, padding: spacing.sm + 2, backgroundColor: colors.surfaceHi, borderRadius: radius.sm }}>
              <Caption color={colors.orange} style={{ ...typography.micro }}>COACH'S TIP</Caption>
              <Caption style={{ marginTop: 4, color: colors.text, lineHeight: 19 }}>{risk.recommendations[0]}</Caption>
            </View>
          )}
        </Card>

        {/* RACE PREDICTOR */}
        {predictions && (
          <>
            <H3 style={styles.sectionLabel}>RACE PREDICTIONS</H3>
            <Card>
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: spacing.sm }}>
                <Caption color={colors.textMuted}>Based on your training</Caption>
                <View style={styles.confidenceBadge(predictions.confidence)}>
                  <Text style={styles.confidenceText}>{predictions.confidence.toUpperCase()} CONFIDENCE</Text>
                </View>
              </View>
              <View style={styles.predictGrid}>
                <PredictCell label="5K" seconds={predictions["5k_seconds"]} />
                <PredictCell label="10K" seconds={predictions["10k_seconds"]} />
                <PredictCell label="HALF" seconds={predictions.half_seconds} />
                <PredictCell label="FULL" seconds={predictions.full_seconds} />
              </View>
            </Card>
          </>
        )}

        {/* WEEKLY REPORT */}
        {report && (
          <>
            <H3 style={styles.sectionLabel}>THIS WEEK</H3>
            <Card>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <View>
                  <Body style={{ fontWeight: "700" }}>{report.totalRuns} runs · {report.totalDistanceKm.toFixed(1)} km</Body>
                  <Caption style={{ marginTop: 2 }}>
                    Longest {report.longestRunKm.toFixed(1)}km · Avg pace {report.avgPaceMinPerKm ? formatPace(report.avgPaceMinPerKm * 60) : "—"}
                  </Caption>
                </View>
                <View style={styles.trendBadge(report.trend)}>
                  <Ionicons name={report.trend === "up" ? "trending-up" : report.trend === "down" ? "trending-down" : "remove"} size={14} color="#fff" />
                  <Text style={styles.trendText}>
                    {report.prevWeekKm > 0
                      ? `${report.trend === "up" ? "+" : report.trend === "down" ? "-" : ""}${Math.abs(Math.round(((report.totalDistanceKm - report.prevWeekKm) / report.prevWeekKm) * 100))}%`
                      : "NEW"}
                  </Text>
                </View>
              </View>
              {report.warnings.length > 0 && (
                <View style={{ marginTop: spacing.md, gap: 4 }}>
                  {report.warnings.map((w, i) => (
                    <View key={i} style={{ flexDirection: "row", gap: 6, alignItems: "flex-start" }}>
                      <Ionicons name="warning-outline" size={14} color={colors.warning} />
                      <Caption color={colors.warning} style={{ flex: 1 }}>{w}</Caption>
                    </View>
                  ))}
                </View>
              )}
            </Card>
          </>
        )}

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
              <Caption style={{ marginTop: spacing.sm }}>{plan.weeks?.[(plan.current_week ?? 1) - 1]?.focus ?? "Train smart."}</Caption>
            </Card>
          </>
        )}

        {/* Empty state when no plan */}
        {!plan && (
          <Card style={{ alignItems: "center", paddingVertical: spacing.xl, marginTop: spacing.lg }}>
            <Ionicons name="rocket-outline" size={32} color={colors.orange} />
            <H3 style={{ marginTop: spacing.sm, textAlign: "center" }}>Your marathon{"\n"}journey starts here.</H3>
            <Muted style={{ marginTop: spacing.sm, textAlign: "center" }}>Build your AI-personalized plan to begin.</Muted>
            <Button title="Build my plan" onPress={() => router.push("/(tabs)/training")} style={{ marginTop: spacing.md }} testID="dash-build-plan" />
          </Card>
        )}

        {/* Achievements preview */}
        {achievements.length > 0 && (
          <>
            <H3 style={styles.sectionLabel}>BADGES EARNED · {achievements.length}</H3>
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

function Pillar({ label, value, icon }: { label: string; value: number; icon: any }) {
  const color = value >= 70 ? colors.success : value >= 40 ? colors.warning : colors.danger;
  return (
    <View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
        <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
          <Ionicons name={icon} size={14} color={colors.textMuted} />
          <Caption color={colors.textMuted}>{label}</Caption>
        </View>
        <Caption style={{ fontWeight: "700", color }}>{value}%</Caption>
      </View>
      <View style={styles.pillarTrack}>
        <View style={[styles.pillarFill, { width: `${value}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

function PredictCell({ label, seconds }: { label: string; seconds: number }) {
  return (
    <View style={styles.predictCell}>
      <Micro color={colors.textMuted}>{label}</Micro>
      <Text style={styles.predictTime}>{formatDuration(seconds)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 80 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: spacing.md },
  streak: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.orangeDim, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  demoBanner: { flexDirection: "row", gap: 8, alignItems: "center", padding: spacing.sm + 2, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.warning + "33", marginBottom: spacing.md },
  sectionLabel: { color: colors.textMuted, ...typography.micro, letterSpacing: 1, marginTop: spacing.lg, marginBottom: spacing.sm },

  briefHeader: { flexDirection: "row", gap: 8, alignItems: "center" },
  coachDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.orange },

  todayCta: { marginTop: spacing.sm, flexDirection: "row", alignItems: "center", gap: spacing.md, borderColor: colors.orange, borderWidth: 1 },
  logBubble: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.orange, alignItems: "center", justifyContent: "center" },

  pillarTrack: { height: 6, backgroundColor: colors.surfaceHi, borderRadius: 3, overflow: "hidden" },
  pillarFill: { height: 6, borderRadius: 3 },

  riskDot: { width: 10, height: 10, borderRadius: 5 },
  factorDot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },

  confidenceBadge: (c: string) => ({
    backgroundColor: c === "high" ? colors.success + "33" : c === "medium" ? colors.warning + "33" : colors.danger + "33",
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999,
  }),
  confidenceText: { color: colors.text, fontSize: 9, fontWeight: "800", letterSpacing: 0.5 },

  predictGrid: { flexDirection: "row", gap: spacing.sm },
  predictCell: { flex: 1, backgroundColor: colors.surfaceHi, padding: spacing.sm, borderRadius: radius.md, alignItems: "center", gap: 4 },
  predictTime: { color: colors.orange, fontWeight: "800", fontSize: 16 },

  trendBadge: (t: string) => ({
    flexDirection: "row", gap: 4, alignItems: "center",
    backgroundColor: t === "up" ? colors.success : t === "down" ? colors.danger : colors.surfaceHi,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999,
  }),
  trendText: { color: "#fff", fontWeight: "800", fontSize: 11 },

  progressTrack: { height: 8, backgroundColor: colors.surfaceHi, borderRadius: 4, overflow: "hidden" },
  progressFill: { height: 8, backgroundColor: colors.orange },

  badge: { width: 90, height: 90, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center", padding: spacing.sm },
});
