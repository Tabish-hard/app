// Log Run tab — log a completed run + post-run check-in
import React, { useState, useMemo } from "react";
import { View, StyleSheet, ScrollView, TextInput, Pressable, KeyboardAvoidingView, Platform, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { colors, spacing, radius, typography } from "@/src/theme";
import { Card, H1, H2, H3, Body, Caption, Muted, Micro, Button, Chip } from "@/src/components/ui";
import { useAppData, getBadgeMeta } from "@/src/context/AppDataContext";
import { todayISO, paceFromRun, formatPace, formatDuration, validateNewRun } from "@/src/lib/utils";

export default function LogScreen() {
  const { runs, addRun, deleteRun, reportInjury } = useAppData();

  const [distance, setDistance] = useState("");
  const [duration, setDuration] = useState(""); // minutes
  const [effort, setEffort] = useState(5);
  const [difficulty, setDifficulty] = useState<number | null>(null);
  const [energy, setEnergy] = useState<number | null>(null);
  const [recovery, setRecovery] = useState<number | null>(null);
  const [pain, setPain] = useState(false);
  const [painLoc, setPainLoc] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedBadges, setSavedBadges] = useState<string[]>([]);
  const [warning, setWarning] = useState<string | null>(null);

  const km = parseFloat(distance) || 0;
  const seconds = (parseFloat(duration) || 0) * 60;
  const pace = useMemo(() => (km > 0 ? paceFromRun(km, seconds) / 60 : 0), [km, seconds]); // min/km

  // Detect unrealistic entries
  React.useEffect(() => {
    if (km > 0 && seconds > 0) {
      const w = validateNewRun({ distance_km: km, duration_seconds: seconds }, runs);
      setWarning(w?.message ?? null);
    } else {
      setWarning(null);
    }
  }, [km, seconds, runs]);

  const onSave = async () => {
    if (!km || !seconds) return;
    setSaving(true);
    const { newBadges } = await addRun({
      run_date: todayISO(),
      distance_km: km,
      duration_seconds: seconds,
      pace_min_per_km: pace || undefined,
      effort,
      difficulty: difficulty ?? undefined,
      energy_level: energy ?? undefined,
      recovery_status: recovery ?? undefined,
      pain_reported: pain,
      pain_location: pain && painLoc ? painLoc : undefined,
      notes: notes || undefined,
    });
    if (pain && painLoc) {
      // Map common phrases to injury types
      const lower = painLoc.toLowerCase();
      if (lower.includes("shin")) await reportInjury("shin_splints");
      else if (lower.includes("knee")) await reportInjury("runners_knee");
      else if (lower.includes("achilles") || lower.includes("heel")) await reportInjury("achilles");
      else if (lower.includes("it band") || lower.includes("outer knee")) await reportInjury("it_band");
    }
    setSavedBadges(newBadges);
    // reset form
    setDistance(""); setDuration(""); setEffort(5);
    setDifficulty(null); setEnergy(null); setRecovery(null);
    setPain(false); setPainLoc(""); setNotes("");
    setSaving(false);
    setTimeout(() => setSavedBadges([]), 4000);
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <H1>Log a run</H1>
          <Muted style={{ marginTop: 4 }}>Capture it while it's fresh.</Muted>

          {/* Stats input */}
          <Card style={{ marginTop: spacing.lg, gap: spacing.md }}>
            <View style={{ flexDirection: "row", gap: spacing.md }}>
              <View style={{ flex: 1 }}>
                <Caption style={styles.label}>DISTANCE (KM)</Caption>
                <TextInput value={distance} onChangeText={setDistance} keyboardType="decimal-pad" placeholder="5.0" placeholderTextColor={colors.textDim} style={styles.input} testID="log-distance" />
              </View>
              <View style={{ flex: 1 }}>
                <Caption style={styles.label}>DURATION (MIN)</Caption>
                <TextInput value={duration} onChangeText={setDuration} keyboardType="decimal-pad" placeholder="30" placeholderTextColor={colors.textDim} style={styles.input} testID="log-duration" />
              </View>
            </View>
            {pace > 0 && (
              <View style={styles.paceRow}>
                <Ionicons name="speedometer-outline" size={16} color={colors.orange} />
                <Caption color={colors.orangeBright} style={{ fontWeight: "700" }}>Pace: {pace.toFixed(2)} min/km</Caption>
              </View>
            )}
            {warning && (
              <View style={styles.warningBox}>
                <Ionicons name="warning-outline" size={16} color={colors.warning} />
                <Caption color={colors.warning} style={{ flex: 1, lineHeight: 18 }}>{warning}</Caption>
              </View>
            )}
          </Card>

          {/* Effort */}
          <Section title="Effort" subtitle="How hard did it feel? (1=easy, 10=all-out)">
            <ScaleSelector value={effort} onChange={setEffort} testIDPrefix="log-effort" />
          </Section>

          {/* Check-in */}
          <Section title="Post-run check-in" subtitle="Helps Coach Stride adapt your plan.">
            <Card style={{ gap: spacing.md }}>
              <View>
                <Caption style={styles.label}>How difficult was it?</Caption>
                <ScaleSelector value={difficulty ?? 0} onChange={setDifficulty} testIDPrefix="log-difficulty" />
              </View>
              <View>
                <Caption style={styles.label}>Energy level after</Caption>
                <ScaleSelector value={energy ?? 0} onChange={setEnergy} testIDPrefix="log-energy" />
              </View>
              <View>
                <Caption style={styles.label}>Recovery status</Caption>
                <ScaleSelector value={recovery ?? 0} onChange={setRecovery} testIDPrefix="log-recovery" />
              </View>
              <Pressable onPress={() => setPain(!pain)} style={styles.toggleRow} testID="log-pain-toggle">
                <Body style={{ flex: 1 }}>Any pain?</Body>
                <View style={[styles.toggle, pain && { backgroundColor: colors.danger }]}>
                  <View style={[styles.toggleKnob, pain && { transform: [{ translateX: 18 }] }]} />
                </View>
              </Pressable>
              {pain && (
                <TextInput
                  value={painLoc}
                  onChangeText={setPainLoc}
                  placeholder="Where? e.g. left shin, right knee"
                  placeholderTextColor={colors.textDim}
                  style={styles.input}
                  testID="log-pain-location"
                />
              )}
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder="Notes (optional)"
                placeholderTextColor={colors.textDim}
                multiline
                numberOfLines={2}
                style={[styles.input, { height: 60, textAlignVertical: "top" }]}
                testID="log-notes"
              />
            </Card>
          </Section>

          <Button title={saving ? "Saving…" : "Save Run"} onPress={onSave} loading={saving} disabled={!km || !seconds} fullWidth style={{ marginTop: spacing.lg }} testID="log-save" />

          {savedBadges.length > 0 && (
            <View style={styles.badgeAlert}>
              <Ionicons name="trophy" size={20} color={colors.orange} />
              <View style={{ flex: 1 }}>
                <Body style={{ fontWeight: "800", color: colors.orange }}>New badge unlocked!</Body>
                {savedBadges.map((b) => {
                  const meta = getBadgeMeta(b);
                  return <Caption key={b} style={{ marginTop: 2 }}>{meta?.title}</Caption>;
                })}
              </View>
            </View>
          )}

          {/* Recent runs list */}
          {runs.length > 0 && (
            <View style={{ marginTop: spacing.xl }}>
              <H3 style={{ color: colors.textMuted, ...typography.micro, letterSpacing: 1, marginBottom: spacing.sm }}>RECENT RUNS</H3>
              <View style={{ gap: spacing.sm }}>
                {runs.map((r) => (
                  <Card key={r.id} style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}>
                    <View style={styles.runIcon}>
                      <Ionicons name="footsteps" size={18} color={colors.orange} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Body style={{ fontWeight: "700" }}>{r.distance_km.toFixed(2)} km</Body>
                      <Caption>
                        {formatDuration(r.duration_seconds)} ·{" "}
                        {r.pace_min_per_km ? formatPace(r.pace_min_per_km * 60) : "—"} ·{" "}
                        effort {r.effort ?? "—"}/10
                      </Caption>
                      <Caption color={colors.textDim} style={{ marginTop: 2 }}>{r.run_date}{r.pain_reported ? " · ⚠ pain" : ""}</Caption>
                    </View>
                    <Pressable onPress={() => deleteRun(r.id!)} style={{ padding: 6 }} testID={`log-delete-${r.id}`}>
                      <Ionicons name="trash-outline" size={18} color={colors.textDim} />
                    </Pressable>
                  </Card>
                ))}
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: spacing.lg }}>
      <H3>{title}</H3>
      {subtitle && <Caption style={{ marginTop: 2, marginBottom: spacing.sm }}>{subtitle}</Caption>}
      {children}
    </View>
  );
}

function ScaleSelector({ value, onChange, testIDPrefix }: { value: number; onChange: (v: number) => void; testIDPrefix?: string }) {
  return (
    <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
        <Pressable
          key={n}
          onPress={() => onChange(n)}
          testID={`${testIDPrefix}-${n}`}
          style={[
            styles.scaleDot,
            value === n && { backgroundColor: colors.orange, borderColor: colors.orange },
          ]}
        >
          <Text style={[{ color: colors.textMuted, fontWeight: "700" }, value === n && { color: "#fff" }]}>{n}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 100 },
  label: { ...typography.micro, color: colors.textMuted, marginBottom: 6 },
  input: {
    backgroundColor: colors.bg, color: colors.text,
    paddingHorizontal: spacing.md, paddingVertical: 12,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, fontSize: 16,
  },
  paceRow: { flexDirection: "row", alignItems: "center", gap: 6, paddingTop: 4 },
  warningBox: {
    flexDirection: "row", gap: 8, alignItems: "flex-start",
    backgroundColor: colors.surfaceHi, padding: spacing.sm + 2, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.warning + "55", marginTop: 4,
  },
  toggleRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    backgroundColor: colors.bg, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
  },
  toggle: { width: 42, height: 24, backgroundColor: colors.surfaceHi, borderRadius: 12, padding: 2, justifyContent: "center" },
  toggleKnob: { width: 20, height: 20, borderRadius: 10, backgroundColor: "#fff" },
  scaleDot: {
    width: 32, height: 32, borderRadius: 8, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.surfaceHi, alignItems: "center", justifyContent: "center",
  },
  badgeAlert: {
    flexDirection: "row", gap: spacing.sm, padding: spacing.md, marginTop: spacing.md,
    backgroundColor: colors.orangeDim, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.orange, alignItems: "center",
  },
  runIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.orangeDim, alignItems: "center", justifyContent: "center" },
});
