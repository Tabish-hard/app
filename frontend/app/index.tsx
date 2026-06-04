// Landing page — Stride42 marketing & sign-in entry
import React from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, ImageBackground } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import { colors, spacing, radius, typography } from "@/src/theme";
import { Button, Card, H1, H2, H3, Body, Muted, Caption, Micro } from "@/src/components/ui";

const FEATURES = [
  { icon: "fitness-outline", title: "Adaptive AI Coaching", desc: "Your plan rewrites itself based on every run, fatigue, and pace shift." },
  { icon: "calendar-outline", title: "Personalized Plans", desc: "Half or full marathon plans tuned to your fitness, schedule, and goals." },
  { icon: "shield-checkmark-outline", title: "Injury Prevention", desc: "Smart load management and recovery guidance to keep you running." },
  { icon: "trophy-outline", title: "Milestones & Streaks", desc: "Celebrate every 5K, 10K, half, and the big 42.195." },
  { icon: "trending-up-outline", title: "Race Predictor", desc: "Know your finish time at every distance — updated as you improve." },
  { icon: "chatbubbles-outline", title: "Coach Stride 24/7", desc: "Ask anything — pacing, nutrition, taper week, race day strategy." },
];

const ROADMAP = [
  { week: "Week 1-4", title: "Base Building", desc: "Build aerobic base, run-walk if needed" },
  { week: "Week 5-8", title: "Strength & Endurance", desc: "Longer runs, easy mileage growth" },
  { week: "Week 9-12", title: "Quality Work", desc: "Tempo and intervals introduced safely" },
  { week: "Week 13-16", title: "Peak & Taper", desc: "Hit peak mileage, then taper smart" },
  { week: "Race Day", title: "Finish Line", desc: "Cross 21.1K or 42.195K with confidence" },
];

const TESTIMONIALS = [
  { name: "Aisha K.", text: "Went from 5K to my first half in 14 weeks. Coach Stride adjusted my plan when I had shin pain — total game-changer." },
  { name: "Marcus R.", text: "Other apps gave me static PDFs. Stride42 felt alive — it noticed when I was tired and backed off." },
  { name: "Priya S.", text: "Finished my first marathon at 42. The race predictor was within 90 seconds of my actual time." },
];

const FAQS = [
  { q: "I've never run before. Is this for me?", a: "Yes. Stride42 starts where you are — even at 0 km — and progresses safely." },
  { q: "How does the AI adapt?", a: "After every run we log effort, fatigue, pain, and pace. The AI rewrites the next weeks based on what we see." },
  { q: "What if I get injured?", a: "Coach Stride immediately reduces load and routes you to recovery work, plus injury-specific guidance." },
  { q: "Free vs Premium?", a: "Free: half marathon plans + basic tracking. Premium: full marathon, adaptive coaching, advanced analytics." },
];

export default function Landing() {
  const router = useRouter();

  return (
    <View style={styles.root}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 60 }}>
        {/* Hero */}
        <View style={styles.hero}>
          <LinearGradient
            colors={["#1A0A05", "#0A0A0B"]}
            style={StyleSheet.absoluteFill}
          />
          <SafeAreaView edges={["top"]}>
            <View style={styles.heroInner}>
              <View style={styles.logoRow}>
                <View style={styles.logoMark}>
                  <Text style={styles.logoText}>42</Text>
                </View>
                <Text style={styles.brand}>STRIDE42</Text>
              </View>

              <View style={{ height: 40 }} />

              <Micro color={colors.orangeBright} style={{ marginBottom: 12 }}>AI RUNNING COACH</Micro>
              <Text style={styles.heroTitle}>
                Go From Your{"\n"}
                <Text style={{ color: colors.orange }}>First 5K</Text>{"\n"}
                To Your First{"\n"}
                <Text style={{ color: colors.orange }}>Marathon.</Text>
              </Text>

              <Body color={colors.textMuted} style={{ marginTop: spacing.md, marginBottom: spacing.lg, lineHeight: 24 }}>
                Personalized AI coaching, adaptive training plans, injury prevention, and race-day guidance — built for first-time half and full marathoners.
              </Body>

              <Button
                title="Start Free Today"
                onPress={() => router.push("/(auth)/signup")}
                testID="cta-start-signup"
                fullWidth
              />
              <View style={{ height: 12 }} />
              <Button
                title="I already have an account"
                variant="ghost"
                onPress={() => router.push("/(auth)/login")}
                testID="cta-existing-login"
                fullWidth
              />
            </View>
          </SafeAreaView>
        </View>

        {/* Features */}
        <Section title="Built for first-timers" subtitle="Everything a real running coach gives you — in your pocket.">
          <View style={styles.featuresGrid}>
            {FEATURES.map((f) => (
              <Card key={f.title} style={styles.featureCard} testID={`feature-${f.title}`}>
                <View style={styles.featureIcon}>
                  <Ionicons name={f.icon as any} size={22} color={colors.orange} />
                </View>
                <H3 style={{ marginTop: spacing.sm, marginBottom: 6 }}>{f.title}</H3>
                <Caption style={{ lineHeight: 19 }}>{f.desc}</Caption>
              </Card>
            ))}
          </View>
        </Section>

        {/* Roadmap */}
        <Section title="Your road to 42.195" subtitle="Phase by phase, mile by mile.">
          {ROADMAP.map((r, i) => (
            <View key={r.title} style={styles.roadStep}>
              <View style={styles.roadDotCol}>
                <View style={[styles.roadDot, i === ROADMAP.length - 1 && { backgroundColor: colors.orange }]} />
                {i < ROADMAP.length - 1 && <View style={styles.roadLine} />}
              </View>
              <View style={{ flex: 1, paddingBottom: spacing.lg }}>
                <Micro color={colors.orange}>{r.week}</Micro>
                <H3 style={{ marginVertical: 4 }}>{r.title}</H3>
                <Caption>{r.desc}</Caption>
              </View>
            </View>
          ))}
        </Section>

        {/* Testimonials */}
        <Section title="Real runners. Real finishes.">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md, paddingHorizontal: spacing.lg }}>
            {TESTIMONIALS.map((t) => (
              <Card key={t.name} style={styles.testCard}>
                <Ionicons name="star" size={16} color={colors.orange} />
                <Body style={{ marginTop: spacing.sm, lineHeight: 22 }}>"{t.text}"</Body>
                <Caption style={{ marginTop: spacing.md, color: colors.textMuted }}>— {t.name}</Caption>
              </Card>
            ))}
          </ScrollView>
        </Section>

        {/* Pricing */}
        <Section title="Simple pricing">
          <View style={{ gap: spacing.md }}>
            <Card>
              <Micro color={colors.textMuted}>FREE</Micro>
              <H2 style={{ marginVertical: 6 }}>$0</H2>
              <Caption>Half marathon plans · Basic tracking · Streaks · Milestones</Caption>
            </Card>
            <Card style={{ borderColor: colors.orange, borderWidth: 2 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Micro color={colors.orange}>PREMIUM</Micro>
                <View style={styles.popularBadge}><Micro color="#fff">RECOMMENDED</Micro></View>
              </View>
              <H2 style={{ marginVertical: 6 }}>$9.99<Text style={{ ...typography.body, color: colors.textMuted }}>/mo</Text></H2>
              <Caption>Marathon plans · Adaptive AI coaching · Injury monitoring · Advanced analytics · Unlimited Coach Stride chats</Caption>
            </Card>
          </View>
        </Section>

        {/* FAQ */}
        <Section title="FAQ">
          {FAQS.map((f) => (
            <Card key={f.q} style={{ marginBottom: spacing.sm }}>
              <H3 style={{ marginBottom: 6 }}>{f.q}</H3>
              <Caption style={{ lineHeight: 19 }}>{f.a}</Caption>
            </Card>
          ))}
        </Section>

        {/* Final CTA */}
        <View style={{ padding: spacing.lg, marginTop: spacing.lg }}>
          <Card style={{ alignItems: "center", padding: spacing.xl, backgroundColor: colors.orangeDim, borderColor: colors.orange }}>
            <H1 style={{ textAlign: "center", marginBottom: spacing.sm }}>Lace up.</H1>
            <Muted style={{ textAlign: "center", marginBottom: spacing.lg }}>Your marathon starts with one run.</Muted>
            <Button title="Get Started — It's Free" onPress={() => router.push("/(auth)/signup")} fullWidth testID="cta-final-signup" />
          </Card>
        </View>

        <View style={{ alignItems: "center", paddingVertical: spacing.lg }}>
          <Caption color={colors.textDim}>Stride42 · Made for first-time marathoners.</Caption>
        </View>
      </ScrollView>
    </View>
  );
}

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <View style={{ paddingTop: spacing.xl }}>
      <View style={{ paddingHorizontal: spacing.lg, marginBottom: spacing.md }}>
        <H2>{title}</H2>
        {subtitle && <Muted style={{ marginTop: 4 }}>{subtitle}</Muted>}
      </View>
      <View style={{ paddingHorizontal: spacing.lg }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  hero: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, overflow: "hidden" },
  heroInner: { paddingTop: spacing.md },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  logoMark: {
    width: 40, height: 40, borderRadius: 10,
    backgroundColor: colors.orange,
    alignItems: "center", justifyContent: "center",
  },
  logoText: { color: "#fff", fontWeight: "900", fontSize: 16 },
  brand: { color: colors.text, fontSize: 18, fontWeight: "800", letterSpacing: 2 },
  heroTitle: { color: colors.text, fontSize: 48, fontWeight: "900", lineHeight: 52, letterSpacing: -1.5 },

  featuresGrid: { gap: spacing.md },
  featureCard: { padding: spacing.md },
  featureIcon: {
    width: 44, height: 44, borderRadius: 12,
    backgroundColor: colors.orangeDim,
    alignItems: "center", justifyContent: "center",
  },

  roadStep: { flexDirection: "row", gap: spacing.md },
  roadDotCol: { alignItems: "center", width: 24 },
  roadDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.surfaceHi, borderWidth: 2, borderColor: colors.orange, marginTop: 4 },
  roadLine: { width: 2, flex: 1, backgroundColor: colors.border, marginVertical: 4 },

  testCard: { width: 280, padding: spacing.md },

  popularBadge: {
    backgroundColor: colors.orange,
    paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: radius.pill,
  },
});
