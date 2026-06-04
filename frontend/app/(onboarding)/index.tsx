// Multi-step onboarding (single file with 5 steps).
import React, { useState, useMemo } from "react";
import { View, Text, StyleSheet, ScrollView, TextInput, Pressable, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { colors, spacing, radius, typography } from "@/src/theme";
import { Button, H1, H2, H3, Body, Caption, Muted, Chip } from "@/src/components/ui";
import { useAuth } from "@/src/context/AuthContext";
import { useAppData } from "@/src/context/AppDataContext";
import { api } from "@/src/lib/api";
import type { UserProfile } from "@/src/lib/types";

type Step = 1 | 2 | 3 | 4 | 5;

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

export default function OnboardingIndex() {
  const router = useRouter();
  const { profile, saveProfile, user } = useAuth();
  const { setPlan } = useAppData();
  const [step, setStep] = useState<Step>(1);
  const [generating, setGenerating] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const [form, setForm] = useState<UserProfile>({
    name: profile?.name ?? "",
    age: profile?.age,
    gender: profile?.gender,
    height_cm: profile?.height_cm,
    weight_kg: profile?.weight_kg,
    longest_run_km: profile?.longest_run_km ?? 0,
    weekly_mileage_km: profile?.weekly_mileage_km ?? 0,
    avg_pace_min_per_km: profile?.avg_pace_min_per_km,
    fastest_5k_seconds: profile?.fastest_5k_seconds,
    previous_half: profile?.previous_half ?? false,
    previous_full: profile?.previous_full ?? false,
    days_per_week: profile?.days_per_week ?? 3,
    preferred_days: profile?.preferred_days ?? [],
    long_run_day: profile?.long_run_day ?? "sunday",
    goal_race: profile?.goal_race ?? "half",
    target_race_date: profile?.target_race_date,
    goal_time_seconds: profile?.goal_time_seconds,
    injury_history: profile?.injury_history ?? "",
    current_injuries: profile?.current_injuries ?? "",
    fitness_level: profile?.fitness_level ?? "beginner",
  });

  const update = (patch: Partial<UserProfile>) => setForm((f) => ({ ...f, ...patch }));

  const toggleDay = (d: string) => {
    const cur = form.preferred_days ?? [];
    if (cur.includes(d)) update({ preferred_days: cur.filter((x) => x !== d) });
    else update({ preferred_days: [...cur, d] });
  };

  const canNext = useMemo(() => {
    if (step === 1) return !!form.name && !!form.age;
    if (step === 2) return form.longest_run_km !== undefined;
    if (step === 3) return (form.days_per_week ?? 0) > 0;
    if (step === 4) return !!form.goal_race;
    return true;
  }, [step, form]);

  const onFinish = async () => {
    setErr(null);
    setGenerating(true);
    try {
      // Save profile + onboarded flag
      await saveProfile({ ...form, onboarded: true });
      // Generate AI plan
      const res = await api.generatePlan({ ...form, id: user?.id });
      const plan = res.plan;
      await setPlan({ ...plan, current_week: 1, start_date: new Date().toISOString().slice(0, 10) });
      router.replace("/(tabs)/dashboard");
    } catch (e: any) {
      console.warn("Onboarding finish error:", e);
      setErr(e.message || "Failed to generate plan. You can try again from the Training tab.");
      // Still mark onboarded so user reaches dashboard
      await saveProfile({ ...form, onboarded: true });
      setTimeout(() => router.replace("/(tabs)/dashboard"), 1500);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            onPress={() => (step === 1 ? router.back() : setStep((s) => (s - 1) as Step))}
            style={styles.back}
            testID="onboarding-back"
          >
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${(step / 5) * 100}%` }]} />
          </View>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {step === 1 && <StepPersonal form={form} update={update} />}
          {step === 2 && <StepExperience form={form} update={update} />}
          {step === 3 && <StepAvailability form={form} update={update} toggleDay={toggleDay} />}
          {step === 4 && <StepGoals form={form} update={update} />}
          {step === 5 && <StepHealth form={form} update={update} />}

          {err && <Caption color={colors.danger} style={{ marginTop: spacing.md }}>{err}</Caption>}
        </ScrollView>

        <View style={styles.footer}>
          {step < 5 ? (
            <Button
              title="Continue"
              onPress={() => setStep((s) => (s + 1) as Step)}
              disabled={!canNext}
              fullWidth
              testID="onboarding-next"
            />
          ) : (
            <Button
              title={generating ? "Building your plan…" : "Generate My Training Plan"}
              onPress={onFinish}
              loading={generating}
              fullWidth
              testID="onboarding-finish"
            />
          )}
          <Caption style={{ textAlign: "center", marginTop: spacing.sm, color: colors.textDim }}>Step {step} of 5</Caption>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function StepPersonal({ form, update }: any) {
  return (
    <View style={{ gap: spacing.md }}>
      <Caption color={colors.orange} style={{ ...typography.micro }}>ABOUT YOU</Caption>
      <H1>Let's get to know{"\n"}you, runner.</H1>
      <Muted style={{ marginBottom: spacing.md }}>This helps us build a plan that fits your body.</Muted>

      <Field label="Your name" value={form.name} onChangeText={(v: string) => update({ name: v })} placeholder="Alex" testID="ob-name" />
      <Field label="Age" value={form.age?.toString() ?? ""} onChangeText={(v: string) => update({ age: parseInt(v) || undefined })} placeholder="30" keyboardType="number-pad" testID="ob-age" />

      <Caption style={styles.fieldLabel}>Gender</Caption>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        {(["male", "female", "other", "prefer_not"] as const).map((g) => (
          <Chip key={g} label={g === "prefer_not" ? "Prefer not to say" : g[0].toUpperCase() + g.slice(1)} active={form.gender === g} onPress={() => update({ gender: g })} testID={`ob-gender-${g}`} />
        ))}
      </View>

      <View style={{ flexDirection: "row", gap: spacing.md }}>
        <View style={{ flex: 1 }}>
          <Field label="Height (cm)" value={form.height_cm?.toString() ?? ""} onChangeText={(v: string) => update({ height_cm: parseFloat(v) || undefined })} placeholder="170" keyboardType="number-pad" testID="ob-height" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Weight (kg)" value={form.weight_kg?.toString() ?? ""} onChangeText={(v: string) => update({ weight_kg: parseFloat(v) || undefined })} placeholder="70" keyboardType="number-pad" testID="ob-weight" />
        </View>
      </View>
    </View>
  );
}

function StepExperience({ form, update }: any) {
  return (
    <View style={{ gap: spacing.md }}>
      <Caption color={colors.orange} style={{ ...typography.micro }}>RUNNING EXPERIENCE</Caption>
      <H1>Where are you{"\n"}right now?</H1>
      <Muted style={{ marginBottom: spacing.md }}>Honest answers = better plan.</Muted>

      <Caption style={styles.fieldLabel}>Fitness level</Caption>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        {(["beginner", "intermediate", "advanced"] as const).map((l) => (
          <Chip key={l} label={l[0].toUpperCase() + l.slice(1)} active={form.fitness_level === l} onPress={() => update({ fitness_level: l })} testID={`ob-level-${l}`} />
        ))}
      </View>

      <Field label="Longest run ever (km)" value={form.longest_run_km?.toString() ?? "0"} onChangeText={(v: string) => update({ longest_run_km: parseFloat(v) || 0 })} placeholder="5" keyboardType="decimal-pad" testID="ob-longest" />
      <Field label="Current weekly mileage (km)" value={form.weekly_mileage_km?.toString() ?? "0"} onChangeText={(v: string) => update({ weekly_mileage_km: parseFloat(v) || 0 })} placeholder="15" keyboardType="decimal-pad" testID="ob-weekly" />
      <Field label="Average pace (min/km)" value={form.avg_pace_min_per_km?.toString() ?? ""} onChangeText={(v: string) => update({ avg_pace_min_per_km: parseFloat(v) || undefined })} placeholder="6.5" keyboardType="decimal-pad" testID="ob-pace" />
      <Field label="Fastest 5K (minutes)" value={form.fastest_5k_seconds ? (form.fastest_5k_seconds / 60).toString() : ""} onChangeText={(v: string) => update({ fastest_5k_seconds: v ? Math.round(parseFloat(v) * 60) : undefined })} placeholder="28" keyboardType="decimal-pad" testID="ob-5k" />

      <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>
        <ToggleRow label="I've done a half marathon before" value={!!form.previous_half} onChange={(v) => update({ previous_half: v })} testID="ob-prev-half" />
        <ToggleRow label="I've done a full marathon before" value={!!form.previous_full} onChange={(v) => update({ previous_full: v })} testID="ob-prev-full" />
      </View>
    </View>
  );
}

function StepAvailability({ form, update, toggleDay }: any) {
  return (
    <View style={{ gap: spacing.md }}>
      <Caption color={colors.orange} style={{ ...typography.micro }}>YOUR SCHEDULE</Caption>
      <H1>When can{"\n"}you run?</H1>
      <Muted style={{ marginBottom: spacing.md }}>We'll build around your real life.</Muted>

      <Field label="Days per week you can run" value={form.days_per_week?.toString() ?? "3"} onChangeText={(v: string) => update({ days_per_week: parseInt(v) || 3 })} placeholder="4" keyboardType="number-pad" testID="ob-days-per-week" />

      <Caption style={styles.fieldLabel}>Preferred running days</Caption>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {DAYS.map((d) => (
          <Chip key={d} label={d.slice(0, 3).toUpperCase()} active={form.preferred_days?.includes(d)} onPress={() => toggleDay(d)} testID={`ob-day-${d}`} />
        ))}
      </View>

      <Caption style={styles.fieldLabel}>Long run day</Caption>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {DAYS.map((d) => (
          <Chip key={d} label={d.slice(0, 3).toUpperCase()} active={form.long_run_day === d} onPress={() => update({ long_run_day: d })} testID={`ob-longday-${d}`} />
        ))}
      </View>
    </View>
  );
}

function StepGoals({ form, update }: any) {
  return (
    <View style={{ gap: spacing.md }}>
      <Caption color={colors.orange} style={{ ...typography.micro }}>YOUR GOAL</Caption>
      <H1>Pick your race.</H1>
      <Muted style={{ marginBottom: spacing.md }}>This is the finish line we'll chase.</Muted>

      <View style={{ gap: spacing.sm }}>
        <Pressable onPress={() => update({ goal_race: "half" })} style={[styles.bigCard, form.goal_race === "half" && styles.bigCardActive]} testID="ob-goal-half">
          <View style={{ flex: 1 }}>
            <H3>Half Marathon</H3>
            <Caption style={{ marginTop: 4 }}>21.1 km · 10-14 weeks · Great first race</Caption>
          </View>
          {form.goal_race === "half" && <Ionicons name="checkmark-circle" size={24} color={colors.orange} />}
        </Pressable>
        <Pressable onPress={() => update({ goal_race: "full" })} style={[styles.bigCard, form.goal_race === "full" && styles.bigCardActive]} testID="ob-goal-full">
          <View style={{ flex: 1 }}>
            <H3>Full Marathon</H3>
            <Caption style={{ marginTop: 4 }}>42.195 km · 14-20 weeks · The ultimate test</Caption>
          </View>
          {form.goal_race === "full" && <Ionicons name="checkmark-circle" size={24} color={colors.orange} />}
        </Pressable>
      </View>

      <Field label="Target race date (YYYY-MM-DD, e.g. 2026-08-15)" value={form.target_race_date ?? ""} onChangeText={(v: string) => update({ target_race_date: v })} placeholder="2026-08-15" testID="ob-race-date" />
      <Field label="Goal finish time in minutes (optional)" value={form.goal_time_seconds ? (form.goal_time_seconds / 60).toString() : ""} onChangeText={(v: string) => update({ goal_time_seconds: v ? Math.round(parseFloat(v) * 60) : undefined })} placeholder="120" keyboardType="decimal-pad" testID="ob-goal-time" />
    </View>
  );
}

function StepHealth({ form, update }: any) {
  return (
    <View style={{ gap: spacing.md }}>
      <Caption color={colors.orange} style={{ ...typography.micro }}>HEALTH</Caption>
      <H1>One last thing.</H1>
      <Muted style={{ marginBottom: spacing.md }}>So we can keep you safe.</Muted>

      <View>
        <Caption style={styles.fieldLabel}>Past injury history (optional)</Caption>
        <TextInput
          multiline
          numberOfLines={3}
          value={form.injury_history}
          onChangeText={(v) => update({ injury_history: v })}
          placeholder="e.g. Shin splints in 2023, no current pain"
          placeholderTextColor={colors.textDim}
          style={[styles.input, { height: 80, textAlignVertical: "top" }]}
          testID="ob-injury-history"
        />
      </View>

      <View>
        <Caption style={styles.fieldLabel}>Current injuries or pain (optional)</Caption>
        <TextInput
          multiline
          numberOfLines={3}
          value={form.current_injuries}
          onChangeText={(v) => update({ current_injuries: v })}
          placeholder="e.g. None"
          placeholderTextColor={colors.textDim}
          style={[styles.input, { height: 80, textAlignVertical: "top" }]}
          testID="ob-current-injuries"
        />
      </View>

      <View style={styles.tipBox}>
        <Ionicons name="bulb-outline" size={18} color={colors.orange} />
        <Body style={{ flex: 1, color: colors.textMuted, lineHeight: 20 }}>
          Coach Stride will use this to keep your plan safe and adjust if anything flares up.
        </Body>
      </View>
    </View>
  );
}

function Field({ label, testID, ...rest }: any) {
  return (
    <View>
      <Caption style={styles.fieldLabel}>{label}</Caption>
      <TextInput {...rest} testID={testID} placeholderTextColor={colors.textDim} style={styles.input} />
    </View>
  );
}

function ToggleRow({ label, value, onChange, testID }: { label: string; value: boolean; onChange: (v: boolean) => void; testID?: string }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={styles.toggleRow} testID={testID}>
      <Body style={{ flex: 1 }}>{label}</Body>
      <View style={[styles.toggle, value && { backgroundColor: colors.orange }]}>
        <View style={[styles.toggleKnob, value && { transform: [{ translateX: 18 }] }]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm, paddingBottom: spacing.md, gap: spacing.md,
  },
  back: { width: 40, height: 40, justifyContent: "center" },
  progressTrack: { flex: 1, height: 4, backgroundColor: colors.surface, borderRadius: 2, overflow: "hidden" },
  progressFill: { height: 4, backgroundColor: colors.orange },
  scroll: { padding: spacing.lg, paddingBottom: 120 },
  footer: { padding: spacing.lg, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.bg },
  fieldLabel: { marginBottom: 6, color: colors.textMuted, fontWeight: "600", marginTop: 4 },
  input: {
    backgroundColor: colors.surface, color: colors.text,
    paddingHorizontal: spacing.md, paddingVertical: 14, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border, fontSize: 16,
  },
  bigCard: {
    backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg,
    borderWidth: 2, borderColor: colors.border,
    flexDirection: "row", alignItems: "center", gap: spacing.md,
  },
  bigCardActive: { borderColor: colors.orange, backgroundColor: colors.orangeDim },
  toggleRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    backgroundColor: colors.surface, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
  },
  toggle: { width: 42, height: 24, backgroundColor: colors.surfaceHi, borderRadius: 12, padding: 2, justifyContent: "center" },
  toggleKnob: { width: 20, height: 20, borderRadius: 10, backgroundColor: "#fff" },
  tipBox: { flexDirection: "row", gap: 10, backgroundColor: colors.surface, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: "flex-start" },
});
