// Training Plan tab — view full plan, week-by-week
import React, { useState } from "react";
import { View, StyleSheet, ScrollView, Pressable, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { colors, spacing, radius, typography } from "@/src/theme";
import { Card, H1, H2, H3, Body, Caption, Muted, Micro, Button, Chip } from "@/src/components/ui";
import { useAuth } from "@/src/context/AuthContext";
import { useAppData } from "@/src/context/AppDataContext";
import { api } from "@/src/lib/api";

export default function TrainingScreen() {
  const { profile, user } = useAuth();
  const { plan, setPlan, runs, injuries, advanceWeek } = useAppData();
  const [selectedWeek, setSelectedWeek] = useState(plan?.current_week ?? 1);
  const [generating, setGenerating] = useState(false);
  const [adapting, setAdapting] = useState(false);
  const [adaptResult, setAdaptResult] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);

  const regenerate = async () => {
    if (!profile) return;
    setErr(null);
    setGenerating(true);
    try {
      const res = await api.generatePlan({ ...profile, id: user?.id });
      await setPlan({ ...res.plan, current_week: 1, start_date: new Date().toISOString().slice(0, 10) });
      setSelectedWeek(1);
    } catch (e: any) {
      setErr(e.message || "Failed to generate plan");
    } finally {
      setGenerating(false);
    }
  };

  const adaptPlan = async () => {
    if (!plan || !profile) return;
    setErr(null);
    setAdapting(true);
    try {
      const res = await api.adaptPlan({
        profile,
        current_plan: plan,
        recent_runs: runs.slice(0, 10),
        missed_workouts: 0,
        active_injuries: injuries,
        week_number: plan.current_week ?? 1,
      });
      setAdaptResult(res);
    } catch (e: any) {
      setErr(e.message || "Failed to analyze");
    } finally {
      setAdapting(false);
    }
  };

  const applyAdjustment = async () => {
    if (!plan || !adaptResult?.adjustments) return;
    const adj = adaptResult.adjustments;
    const pctChange = typeof adj.next_week_mileage_pct_change === "number" ? adj.next_week_mileage_pct_change : 0;
    const extraRest = adj.extra_rest_days || 0;
    const skipQuality = !!adj.skip_quality_sessions;

    // Apply to next week (or current if at last week)
    const targetWeekIdx = Math.min((plan.current_week ?? 1), plan.total_weeks - 1);
    const weeks = plan.weeks.map((w, i) => {
      if (i !== targetWeekIdx) return w;
      let workouts = w.workouts.map((wo) => {
        let next = { ...wo };
        if (typeof next.distance_km === "number" && next.distance_km > 0) {
          next.distance_km = Math.round(next.distance_km * (1 + pctChange) * 10) / 10;
        }
        if (skipQuality && (next.type === "tempo" || next.type === "interval")) {
          next.type = "easy";
          next.description = `[Adjusted] Easy run instead of ${wo.type}. ${next.description}`;
        }
        return next;
      });
      // Add extra rest days by swapping easiest non-rest day(s) to rest
      for (let r = 0; r < extraRest; r++) {
        const idx = workouts.findIndex((x) => x.type === "easy" || x.type === "recovery");
        if (idx >= 0) workouts[idx] = { ...workouts[idx], type: "rest", distance_km: null, duration_min: null, description: "Rest day (added by Coach Stride)" };
      }
      const total = workouts.reduce((s, x) => s + (x.distance_km || 0), 0);
      return { ...w, workouts, total_distance_km: Math.round(total * 10) / 10, focus: adj.focus || w.focus };
    });
    await setPlan({ ...plan, weeks });
    setAdaptResult({ ...adaptResult, _applied: true });
  };

  if (!plan) {
    return (
      <SafeAreaView style={styles.root} edges={["top"]}>
        <View style={styles.empty}>
          <Ionicons name="calendar-outline" size={48} color={colors.textMuted} />
          <H2 style={{ marginTop: spacing.md }}>No plan yet</H2>
          <Muted style={{ textAlign: "center", marginTop: spacing.sm }}>Let Coach Stride build your personalized training plan.</Muted>
          <Button
            title={generating ? "Generating…" : "Generate My Plan"}
            onPress={regenerate}
            loading={generating}
            style={{ marginTop: spacing.lg }}
            testID="plan-generate-cta"
          />
          {err && <Caption color={colors.danger} style={{ marginTop: spacing.md }}>{err}</Caption>}
        </View>
      </SafeAreaView>
    );
  }

  const currentWeek = plan.weeks?.[selectedWeek - 1];

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <View>
          <Micro color={colors.orange}>{plan.goal_race?.toUpperCase()} MARATHON</Micro>
          <H1 style={{ marginTop: 2 }}>Your Plan</H1>
        </View>
        <Pressable onPress={regenerate} style={styles.iconBtn} testID="plan-regenerate">
          <Ionicons name="refresh" size={20} color={colors.text} />
        </Pressable>
      </View>

      {plan.philosophy && (
        <View style={{ paddingHorizontal: spacing.lg, marginBottom: spacing.sm }}>
          <Caption style={{ fontStyle: "italic", color: colors.textMuted, lineHeight: 19 }}>"{plan.philosophy}"</Caption>
        </View>
      )}

      {/* Week chips */}
      <View style={{ height: 56, justifyContent: "center" }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingHorizontal: spacing.lg }}
        >
          {plan.weeks?.map((w) => (
            <Chip
              key={w.week_number}
              label={`W${w.week_number}`}
              active={selectedWeek === w.week_number}
              onPress={() => setSelectedWeek(w.week_number)}
              testID={`plan-week-${w.week_number}`}
            />
          ))}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.sm, paddingBottom: 100 }}>
        {currentWeek && (
          <>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: spacing.md }}>
              <View>
                <H2>Week {currentWeek.week_number}</H2>
                <Caption style={{ marginTop: 4 }}>{currentWeek.focus}</Caption>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Caption color={colors.textMuted}>TOTAL</Caption>
                <Body style={{ ...typography.h3, color: colors.orange, fontWeight: "800" }}>{currentWeek.total_distance_km} km</Body>
              </View>
            </View>

            <View style={{ gap: spacing.sm }}>
              {currentWeek.workouts.map((w, i) => (
                <Card key={i} style={styles.workoutRow}>
                  <View style={styles.dayBubble}>
                    <Text style={styles.dayBubbleText}>{w.day.slice(0, 3).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
                      <View style={styles.typeBadge(w.type)}>
                        <Text style={styles.typeBadgeText}>{w.type.toUpperCase()}</Text>
                      </View>
                      {w.distance_km && <Caption color={colors.textMuted}>{w.distance_km} km</Caption>}
                    </View>
                    <Body style={{ marginTop: 4, lineHeight: 19 }}>{w.description}</Body>
                    {w.pace_target && <Caption color={colors.textMuted} style={{ marginTop: 4 }}>Pace: {w.pace_target}</Caption>}
                  </View>
                </Card>
              ))}
            </View>

            {selectedWeek === (plan.current_week ?? 1) && selectedWeek < plan.total_weeks && (
              <Button
                title="Mark week complete →"
                variant="secondary"
                onPress={advanceWeek}
                style={{ marginTop: spacing.lg }}
                testID="plan-advance-week"
              />
            )}
          </>
        )}

        {/* Adaptive coaching */}
        <View style={{ marginTop: spacing.xl }}>
          <View style={styles.sectionHeader}>
            <H3 style={{ color: colors.textMuted, ...typography.micro, letterSpacing: 1 }}>ADAPTIVE COACHING</H3>
          </View>
          <Card>
            <Body style={{ marginBottom: spacing.md, color: colors.textMuted, lineHeight: 21 }}>
              Coach Stride will analyze your last 10 runs, recovery, and any injuries — then adjust your plan.
            </Body>
            <Button
              title={adapting ? "Analyzing…" : "Analyze & Adapt My Plan"}
              onPress={adaptPlan}
              loading={adapting}
              icon={<Ionicons name="sparkles" size={16} color="#fff" />}
              testID="plan-adapt"
            />
            {adaptResult && (
              <View style={{ marginTop: spacing.md }}>
                <View style={styles.adjustmentCard}>
                  <View style={{ flexDirection: "row", gap: 8, alignItems: "center", marginBottom: spacing.sm }}>
                    <Ionicons name="sparkles" size={16} color={colors.orange} />
                    <Caption color={colors.orange} style={{ ...typography.micro, letterSpacing: 1 }}>
                      {(adaptResult.trigger || "ANALYSIS").toUpperCase().replace(/_/g, " ")}
                    </Caption>
                  </View>
                  <Body style={{ lineHeight: 22, marginBottom: spacing.sm }}>{adaptResult.reasoning}</Body>

                  {adaptResult.adjustments && (
                    <View style={styles.adjustList}>
                      {typeof adaptResult.adjustments.next_week_mileage_pct_change === "number" && adaptResult.adjustments.next_week_mileage_pct_change !== 0 && (
                        <AdjustRow
                          icon="trending-up"
                          label="Next week mileage"
                          value={`${adaptResult.adjustments.next_week_mileage_pct_change > 0 ? "+" : ""}${Math.round(adaptResult.adjustments.next_week_mileage_pct_change * 100)}%`}
                          danger={adaptResult.adjustments.next_week_mileage_pct_change < 0}
                        />
                      )}
                      {adaptResult.adjustments.skip_quality_sessions && (
                        <AdjustRow icon="pause-circle" label="Quality sessions" value="Skipped" danger />
                      )}
                      {adaptResult.adjustments.extra_rest_days > 0 && (
                        <AdjustRow icon="bed" label="Extra rest days" value={`+${adaptResult.adjustments.extra_rest_days}`} />
                      )}
                      {adaptResult.adjustments.focus && (
                        <AdjustRow icon="flag" label="Focus" value={adaptResult.adjustments.focus} />
                      )}
                    </View>
                  )}

                  {adaptResult.motivational_message && (
                    <View style={{ marginTop: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border }}>
                      <Caption color={colors.orangeBright} style={{ fontStyle: "italic", lineHeight: 20 }}>
                        "{adaptResult.motivational_message}"
                      </Caption>
                    </View>
                  )}

                  {adaptResult.needs_adjustment !== false && !adaptResult._applied && adaptResult.adjustments && (
                    <Button
                      title="Apply these changes to my plan"
                      onPress={applyAdjustment}
                      style={{ marginTop: spacing.md }}
                      icon={<Ionicons name="checkmark-circle" size={16} color="#fff" />}
                      testID="plan-adapt-apply"
                    />
                  )}
                  {adaptResult._applied && (
                    <View style={{ marginTop: spacing.md, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center" }}>
                      <Ionicons name="checkmark-done" size={16} color={colors.success} />
                      <Caption color={colors.success} style={{ fontWeight: "700" }}>Applied to your plan</Caption>
                    </View>
                  )}
                </View>
              </View>
            )}
          </Card>
        </View>

        {err && <Caption color={colors.danger} style={{ marginTop: spacing.md }}>{err}</Caption>}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg },
  sectionHeader: { marginBottom: spacing.sm },
  workoutRow: { flexDirection: "row", gap: spacing.md, padding: spacing.md, alignItems: "flex-start" },
  dayBubble: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surfaceHi, alignItems: "center", justifyContent: "center" },
  dayBubbleText: { color: colors.text, fontWeight: "800", fontSize: 11 },
  typeBadge: (type: string) => ({
    backgroundColor:
      type === "long" ? colors.orange :
      type === "tempo" ? colors.warning :
      type === "interval" ? colors.danger :
      type === "rest" ? colors.surfaceHi :
      colors.success,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999,
  }),
  typeBadgeText: { color: "#fff", fontSize: 10, fontWeight: "800", letterSpacing: 0.5 },
  adjustmentCard: {
    padding: spacing.md,
    backgroundColor: colors.orangeDim,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.orange,
  },
  adjustList: { gap: 8, marginTop: spacing.xs },
  adjustRow: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: colors.surface, padding: 10, borderRadius: radius.md,
  },
});

function AdjustRow({ icon, label, value, danger }: { icon: any; label: string; value: string; danger?: boolean }) {
  return (
    <View style={styles.adjustRow}>
      <Ionicons name={icon} size={16} color={danger ? colors.danger : colors.orange} />
      <Caption style={{ flex: 1, color: colors.text }}>{label}</Caption>
      <Caption style={{ fontWeight: "800", color: danger ? colors.danger : colors.orange }}>{value}</Caption>
    </View>
  );
}
