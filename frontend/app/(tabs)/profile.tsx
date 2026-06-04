// Profile tab — photo, lifetime stats, PRs, running level, injury hub, premium, sign out
import React, { useEffect, useMemo, useState } from "react";
import { View, StyleSheet, ScrollView, Pressable, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { colors, spacing, radius, typography } from "@/src/theme";
import { Card, H1, H2, H3, Body, Caption, Muted, Micro, Button } from "@/src/components/ui";
import { useAuth } from "@/src/context/AuthContext";
import { useAppData, getBadgeMeta } from "@/src/context/AppDataContext";
import { api } from "@/src/lib/api";
import { allBadges } from "@/src/lib/utils";
import {
  formatDuration, formatPace, lifetimeStats, personalRecords,
  computeReadinessBreakdown,
} from "@/src/lib/utils";

export default function ProfileScreen() {
  const router = useRouter();
  const { profile, signOut, supabaseEnabled, saveProfile } = useAuth();
  const { runs, achievements, injuries, clearInjury, streak, plan } = useAppData();
  const [injuryGuides, setInjuryGuides] = useState<any>(null);

  const stats = useMemo(() => lifetimeStats(runs), [runs]);
  const prs = useMemo(() => personalRecords(runs), [runs]);
  const targetRaceKm = plan?.goal_race === "full" ? 42.195 : 21.1;
  const readiness = useMemo(
    () => computeReadinessBreakdown({ runs, targetRaceKm, hasActiveInjuries: injuries.length > 0 }),
    [runs, targetRaceKm, injuries]
  );

  useEffect(() => {
    api.getInjuryGuides().then((d) => setInjuryGuides(d.guides)).catch(() => {});
  }, []);

  // Derive running level from data
  const runningLevel = useMemo(() => {
    if (stats.longestRunKm >= 30 || (profile?.previous_full)) return "Marathon Ready";
    if (stats.longestRunKm >= 15 || (profile?.previous_half)) return "Half-Trained";
    if (stats.longestRunKm >= 5) return "5K Runner";
    if (stats.totalRuns > 0) return "Beginner";
    return "New Runner";
  }, [stats, profile]);

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.headerCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(profile?.name?.[0] ?? "R").toUpperCase()}</Text>
          </View>
          <H1 style={{ textAlign: "center", marginTop: spacing.md }}>{profile?.name ?? "Runner"}</H1>
          <Caption style={{ textAlign: "center", marginTop: 4 }}>{profile?.email}</Caption>

          <View style={styles.levelBadge}>
            <Ionicons name="ribbon" size={14} color={colors.orange} />
            <Text style={{ color: colors.orange, fontWeight: "800", fontSize: 12 }}>{runningLevel.toUpperCase()}</Text>
          </View>

          <View style={styles.statsRow}>
            <Stat label="STREAK" value={`${streak}d`} icon="flame" />
            <Stat label="LIFETIME KM" value={stats.totalKm.toFixed(1)} icon="trending-up" />
            <Stat label="HOURS" value={stats.totalHours.toFixed(1)} icon="time-outline" />
          </View>
        </View>

        {/* Race goal card */}
        <H3 style={styles.sectionLabel}>RACE GOAL</H3>
        <Card>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <View>
              <H2>{profile?.goal_race === "full" ? "Full Marathon" : "Half Marathon"}</H2>
              <Caption style={{ marginTop: 4 }}>
                {profile?.target_race_date ?? "No date set"}{profile?.goal_time_seconds ? ` · Goal ${formatDuration(profile.goal_time_seconds)}` : ""}
              </Caption>
            </View>
            <View style={{ alignItems: "center" }}>
              <Text style={{ color: colors.orange, fontSize: 28, fontWeight: "900" }}>{readiness.overall}</Text>
              <Caption color={colors.textMuted}>READY</Caption>
            </View>
          </View>
        </Card>

        {/* PERSONAL RECORDS */}
        <H3 style={styles.sectionLabel}>PERSONAL RECORDS</H3>
        {prs.length > 0 ? (
          <View style={{ gap: spacing.sm }}>
            {prs.map((pr) => (
              <Card key={pr.distance} style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
                <View style={styles.prMedal}>
                  <Ionicons name="trophy" size={18} color={colors.orange} />
                </View>
                <View style={{ flex: 1 }}>
                  <Body style={{ fontWeight: "700" }}>{pr.distance} · {pr.km.toFixed(2)} km</Body>
                  <Caption>{pr.date}</Caption>
                </View>
                <Text style={{ color: colors.orange, fontWeight: "900", fontSize: 18 }}>{formatDuration(pr.seconds)}</Text>
              </Card>
            ))}
          </View>
        ) : (
          <Card style={styles.emptyMini}>
            <Ionicons name="trophy-outline" size={24} color={colors.textDim} />
            <Caption style={{ marginTop: spacing.sm, textAlign: "center" }}>Log a 5K+ run to start setting PRs.</Caption>
          </Card>
        )}

        {/* LIFETIME STATS */}
        <H3 style={styles.sectionLabel}>LIFETIME STATS</H3>
        <Card>
          <View style={styles.statsGrid}>
            <BigStat label="Total Runs" value={stats.totalRuns.toString()} />
            <BigStat label="Total KM" value={stats.totalKm.toFixed(1)} />
            <BigStat label="Longest" value={`${stats.longestRunKm.toFixed(1)} km`} />
            <BigStat label="Fastest Pace" value={stats.fastestPaceMinPerKm > 0 ? `${stats.fastestPaceMinPerKm.toFixed(2)}` : "—"} unit={stats.fastestPaceMinPerKm > 0 ? "min/km" : ""} />
            <BigStat label="Avg Pace" value={stats.avgPaceMinPerKm > 0 ? `${stats.avgPaceMinPerKm.toFixed(2)}` : "—"} unit={stats.avgPaceMinPerKm > 0 ? "min/km" : ""} />
            <BigStat label="Hours" value={stats.totalHours.toFixed(1)} />
          </View>
        </Card>

        {/* BADGES */}
        <H3 style={styles.sectionLabel}>MILESTONES · {achievements.length}/{allBadges().length}</H3>
        <View style={styles.badgeGrid}>
          {allBadges().map((b) => {
            const earned = achievements.includes(b.code);
            return (
              <View key={b.code} style={[styles.badgeBox, earned ? styles.badgeEarned : styles.badgeLocked]}>
                <Ionicons name={earned ? "medal" : "lock-closed-outline"} size={22} color={earned ? colors.orange : colors.textDim} />
                <Caption style={{ marginTop: 6, textAlign: "center", color: earned ? colors.text : colors.textDim, fontWeight: "700" }}>{b.title}</Caption>
              </View>
            );
          })}
        </View>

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
              <Micro color={profile?.is_premium ? colors.orange : colors.textMuted}>{profile?.is_premium ? "PREMIUM" : "FREE PLAN"}</Micro>
              <H3 style={{ marginTop: 4 }}>{profile?.is_premium ? "All features unlocked" : "Basic plans + tracking"}</H3>
            </View>
            <Ionicons name={profile?.is_premium ? "diamond" : "diamond-outline"} size={28} color={colors.orange} />
          </View>
          {!profile?.is_premium && (
            <>
              <View style={{ marginTop: spacing.md, gap: 6 }}>
                <PremiumLine text="Adaptive AI plans" />
                <PremiumLine text="Race predictor + injury prediction" />
                <PremiumLine text="Weekly performance reports" />
                <PremiumLine text="Unlimited Coach Stride chats" />
                <PremiumLine text="Advanced analytics" />
              </View>
              <Button title="Upgrade to Premium" onPress={() => saveProfile({ is_premium: true })} style={{ marginTop: spacing.md }} testID="upgrade-premium" />
              <Caption style={{ marginTop: spacing.sm, color: colors.textDim, textAlign: "center" }}>Payments coming soon — premium unlocked free during preview.</Caption>
            </>
          )}
        </Card>

        {/* Settings */}
        <H3 style={styles.sectionLabel}>ACCOUNT</H3>
        <Card style={{ gap: spacing.md }}>
          <Row label="Supabase sync" value={supabaseEnabled ? "Enabled" : "Demo mode"} />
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

function PremiumLine({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
      <Ionicons name="checkmark-circle" size={14} color={colors.orange} />
      <Caption style={{ color: colors.text, flex: 1 }}>{text}</Caption>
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

function BigStat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <View style={styles.bigStat}>
      <Caption color={colors.textMuted}>{label}</Caption>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 4, marginTop: 2 }}>
        <Text style={styles.bigStatValue}>{value}</Text>
        {unit && <Caption color={colors.textMuted}>{unit}</Caption>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 80 },
  headerCard: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.lg, alignItems: "center", borderWidth: 1, borderColor: colors.border },
  avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.orange, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontSize: 28, fontWeight: "900" },
  levelBadge: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: spacing.md, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: colors.orangeDim, borderRadius: 999, borderWidth: 1, borderColor: colors.orange },
  statsRow: { flexDirection: "row", marginTop: spacing.lg, width: "100%", borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md },
  sectionLabel: { color: colors.textMuted, ...typography.micro, letterSpacing: 1, marginTop: spacing.lg, marginBottom: spacing.sm },
  prMedal: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.orangeDim, alignItems: "center", justifyContent: "center" },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  bigStat: { width: "47%", padding: spacing.sm + 2, backgroundColor: colors.surfaceHi, borderRadius: radius.md },
  bigStatValue: { color: colors.text, fontWeight: "900", fontSize: 20 },
  badgeGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  badgeBox: { width: "23%", aspectRatio: 1, borderRadius: radius.md, alignItems: "center", justifyContent: "center", padding: 6, borderWidth: 1 },
  badgeEarned: { backgroundColor: colors.surface, borderColor: colors.orange },
  badgeLocked: { backgroundColor: colors.bgElevated, borderColor: colors.border, opacity: 0.6 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  emptyMini: { alignItems: "center", padding: spacing.lg },
});
