// Profile tab — stats, achievements, injury hub, premium, race predictor, sign out
import React, { useEffect, useState } from "react";
import { View, StyleSheet, ScrollView, Pressable, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { colors, spacing, radius, typography } from "@/src/theme";
import { Card, H1, H2, H3, Body, Caption, Muted, Micro, Button } from "@/src/components/ui";
import { useAuth } from "@/src/context/AuthContext";
import { useAppData, getBadgeMeta } from "@/src/context/AppDataContext";
import { api } from "@/src/lib/api";
import { formatDuration } from "@/src/lib/utils";

const ALL_BADGES = [
  "first_run", "first_5k", "first_10k", "first_15k",
  "first_half", "first_25k", "first_30k", "first_full",
];

export default function ProfileScreen() {
  const router = useRouter();
  const { profile, signOut, supabaseEnabled, saveProfile } = useAuth();
  const { runs, achievements, injuries, clearInjury, streak } = useAppData();
  const [predictions, setPredictions] = useState<any>(null);
  const [predLoading, setPredLoading] = useState(false);
  const [injuryGuides, setInjuryGuides] = useState<any>(null);

  // Totals
  const totalKm = runs.reduce((s, r) => s + r.distance_km, 0);
  const totalSeconds = runs.reduce((s, r) => s + r.duration_seconds, 0);
  const longest = runs.length ? Math.max(...runs.map((r) => r.distance_km)) : 0;

  useEffect(() => {
    api.getInjuryGuides().then((d) => setInjuryGuides(d.guides)).catch(() => {});
  }, []);

  const predict = async () => {
    if (!runs.length) return;
    setPredLoading(true);
    try {
      const res = await api.predictRaceTimes(runs);
      setPredictions(res.predictions);
    } catch {
      // ignore
    } finally {
      setPredLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header card */}
        <View style={styles.headerCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(profile?.name?.[0] ?? "R").toUpperCase()}</Text>
          </View>
          <H1 style={{ textAlign: "center", marginTop: spacing.md }}>{profile?.name ?? "Runner"}</H1>
          <Caption style={{ textAlign: "center", marginTop: 4 }}>{profile?.email}</Caption>

          <View style={styles.statsRow}>
            <Stat label="STREAK" value={`${streak}d`} icon="flame" />
            <Stat label="TOTAL KM" value={totalKm.toFixed(1)} icon="trending-up" />
            <Stat label="HOURS" value={(totalSeconds / 3600).toFixed(1)} icon="time-outline" />
          </View>
        </View>

        {/* Achievements grid */}
        <H3 style={styles.sectionLabel}>MILESTONES</H3>
        <View style={styles.badgeGrid}>
          {ALL_BADGES.map((code) => {
            const meta = getBadgeMeta(code);
            const earned = achievements.includes(code);
            return (
              <View key={code} style={[styles.badgeBox, earned ? styles.badgeEarned : styles.badgeLocked]}>
                <Ionicons name={earned ? "medal" : "lock-closed-outline"} size={22} color={earned ? colors.orange : colors.textDim} />
                <Caption style={{ marginTop: 6, textAlign: "center", color: earned ? colors.text : colors.textDim, fontWeight: "700" }}>
                  {meta?.title}
                </Caption>
              </View>
            );
          })}
        </View>

        {/* Race predictor */}
        <H3 style={styles.sectionLabel}>RACE PREDICTOR</H3>
        <Card>
          {!predictions ? (
            <View>
              <Caption style={{ lineHeight: 19, marginBottom: spacing.md }}>
                Based on your recent runs, we'll predict your finish times at 5K, 10K, half, and full marathon.
              </Caption>
              <Button title={predLoading ? "Calculating…" : "Predict my times"} onPress={predict} loading={predLoading} disabled={!runs.length} testID="predict-times" />
              {!runs.length && <Caption style={{ marginTop: spacing.sm }}>Log at least one run first.</Caption>}
            </View>
          ) : (
            <View style={{ gap: spacing.sm }}>
              <PredictRow label="5K" seconds={predictions["5k_seconds"]} />
              <PredictRow label="10K" seconds={predictions["10k_seconds"]} />
              <PredictRow label="HALF" seconds={predictions["half_seconds"]} />
              <PredictRow label="FULL" seconds={predictions["full_seconds"]} />
              <Pressable onPress={predict} style={{ marginTop: spacing.sm }}>
                <Caption color={colors.orange}>↻ Refresh</Caption>
              </Pressable>
            </View>
          )}
        </Card>

        {/* Active injuries */}
        {injuries.length > 0 && (
          <>
            <H3 style={styles.sectionLabel}>ACTIVE INJURIES</H3>
            <View style={{ gap: spacing.sm }}>
              {injuries.map((inj) => {
                const guide = injuryGuides?.[inj];
                return (
                  <Card key={inj}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                      <Ionicons name="warning-outline" size={20} color={colors.danger} />
                      <H3 style={{ flex: 1 }}>{guide?.title ?? inj}</H3>
                      <Pressable onPress={() => clearInjury(inj)} testID={`clear-injury-${inj}`}>
                        <Caption color={colors.orange}>Mark resolved</Caption>
                      </Pressable>
                    </View>
                    {guide && (
                      <>
                        <Caption style={{ marginTop: spacing.sm, lineHeight: 19 }}>{guide.summary}</Caption>
                        <View style={{ marginTop: spacing.sm }}>
                          {guide.actions.map((a: string, i: number) => (
                            <Caption key={i} style={{ marginTop: 4 }}>• {a}</Caption>
                          ))}
                        </View>
                      </>
                    )}
                  </Card>
                );
              })}
            </View>
          </>
        )}

        {/* Injury prevention hub */}
        {injuryGuides && (
          <>
            <H3 style={styles.sectionLabel}>INJURY PREVENTION HUB</H3>
            <View style={{ gap: spacing.sm }}>
              {Object.entries(injuryGuides).map(([key, guide]: any) => (
                <Card key={key}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.sm }}>
                    <Ionicons name="medkit-outline" size={18} color={colors.orange} />
                    <H3>{guide.title}</H3>
                  </View>
                  <Caption style={{ lineHeight: 19 }}>{guide.summary}</Caption>
                </Card>
              ))}
            </View>
          </>
        )}

        {/* Premium */}
        <H3 style={styles.sectionLabel}>SUBSCRIPTION</H3>
        <Card style={{ borderColor: profile?.is_premium ? colors.orange : colors.border, borderWidth: profile?.is_premium ? 2 : 1 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <View style={{ flex: 1 }}>
              <Micro color={profile?.is_premium ? colors.orange : colors.textMuted}>
                {profile?.is_premium ? "PREMIUM" : "FREE PLAN"}
              </Micro>
              <H3 style={{ marginTop: 4 }}>
                {profile?.is_premium ? "All features unlocked" : "Half marathon plans + basics"}
              </H3>
            </View>
            <Ionicons name={profile?.is_premium ? "diamond" : "diamond-outline"} size={28} color={colors.orange} />
          </View>
          {!profile?.is_premium && (
            <>
              <Caption style={{ marginTop: spacing.sm, lineHeight: 19 }}>
                Upgrade for marathon plans, unlimited Coach Stride, adaptive coaching, and advanced analytics.
              </Caption>
              <Button
                title="Upgrade to Premium"
                onPress={() => saveProfile({ is_premium: true })}
                style={{ marginTop: spacing.md }}
                testID="upgrade-premium"
              />
              <Caption style={{ marginTop: spacing.sm, color: colors.textDim, textAlign: "center" }}>Payments coming soon — premium unlocked free during preview.</Caption>
            </>
          )}
        </Card>

        {/* Settings */}
        <H3 style={styles.sectionLabel}>ACCOUNT</H3>
        <Card style={{ gap: spacing.md }}>
          <Row label="Supabase sync" value={supabaseEnabled ? "Enabled" : "Demo mode"} />
          <Row label="Goal race" value={profile?.goal_race === "full" ? "Full marathon" : "Half marathon"} />
          <Row label="Fitness level" value={profile?.fitness_level ?? "—"} />
          <Pressable onPress={() => router.push("/(onboarding)")} style={styles.row} testID="edit-profile">
            <Body style={{ flex: 1, color: colors.orange }}>Edit profile / regenerate plan</Body>
            <Ionicons name="chevron-forward" size={16} color={colors.orange} />
          </Pressable>
        </Card>

        <Button title="Sign Out" variant="ghost" onPress={signOut} style={{ marginTop: spacing.lg }} testID="signout" />

        <View style={{ alignItems: "center", paddingVertical: spacing.lg }}>
          <Caption color={colors.textDim}>Stride42 · v1.0</Caption>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function PredictRow({ label, seconds }: { label: string; seconds: number }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }}>
      <Micro color={colors.textMuted}>{label}</Micro>
      <Body style={{ fontWeight: "800", color: colors.orange }}>{formatDuration(seconds)}</Body>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Caption color={colors.textMuted}>{label}</Caption>
      <Body style={{ fontWeight: "600" }}>{value}</Body>
    </View>
  );
}

function Stat({ label, value, icon }: { label: string; value: string; icon: any }) {
  return (
    <View style={{ flex: 1, alignItems: "center", padding: spacing.sm }}>
      <Ionicons name={icon} size={18} color={colors.orange} />
      <Body style={{ fontWeight: "800", marginTop: spacing.xs }}>{value}</Body>
      <Caption color={colors.textMuted} style={{ ...typography.micro }}>{label}</Caption>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 80 },
  headerCard: {
    backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.lg,
    alignItems: "center", borderWidth: 1, borderColor: colors.border,
  },
  avatar: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: colors.orange,
    alignItems: "center", justifyContent: "center",
  },
  avatarText: { color: "#fff", fontSize: 28, fontWeight: "900" },
  statsRow: { flexDirection: "row", marginTop: spacing.lg, width: "100%", borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md },
  sectionLabel: { color: colors.textMuted, ...typography.micro, letterSpacing: 1, marginTop: spacing.lg, marginBottom: spacing.sm },
  badgeGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  badgeBox: {
    width: "23%", aspectRatio: 1, borderRadius: radius.md,
    alignItems: "center", justifyContent: "center", padding: 6,
    borderWidth: 1,
  },
  badgeEarned: { backgroundColor: colors.surface, borderColor: colors.orange },
  badgeLocked: { backgroundColor: colors.bgElevated, borderColor: colors.border, opacity: 0.6 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
});
