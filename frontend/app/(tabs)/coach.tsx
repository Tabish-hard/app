// Coach Stride chat tab
import React, { useState, useRef, useEffect } from "react";
import { View, StyleSheet, ScrollView, TextInput, Pressable, KeyboardAvoidingView, Platform, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { colors, spacing, radius, typography } from "@/src/theme";
import { Card, H1, H2, Body, Caption, Muted, Button } from "@/src/components/ui";
import { useAuth } from "@/src/context/AuthContext";
import { useAppData } from "@/src/context/AppDataContext";
import { api } from "@/src/lib/api";
import { deriveLiveProfile } from "@/src/lib/utils";
import type { CoachMessage } from "@/src/lib/types";

const SUGGESTIONS = [
  "How should I pace my long run?",
  "I'm feeling tired this week. What should I do?",
  "Any nutrition tips for race day?",
  "How do I taper before the race?",
];

export default function CoachScreen() {
  const { profile, user } = useAuth();
  const { coachMessages, addCoachMessage, clearCoachMessages, runs, plan } = useAppData();
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
  }, [coachMessages.length]);

  const sessionId = `coach-${user?.id ?? "demo"}`;

  const send = async (text: string) => {
    if (!text.trim() || sending) return;
    const userMsg: CoachMessage = { id: `m_${Date.now()}`, role: "user", content: text, created_at: new Date().toISOString() };
    await addCoachMessage(userMsg);
    setInput("");
    setSending(true);

    try {
      const planSummary = plan ? `${plan.goal_race} marathon plan, week ${plan.current_week ?? 1}/${plan.total_weeks}` : undefined;
      const liveProfile = profile ? deriveLiveProfile(profile, runs) : undefined;
      const res = await api.coachChatSync({
        session_id: sessionId,
        message: text,
        profile: liveProfile,
        recent_runs: runs.slice(0, 5),
        current_plan_summary: planSummary,
      });
      await addCoachMessage({
        id: `m_${Date.now()}_a`,
        role: "assistant",
        content: res.reply,
        created_at: new Date().toISOString(),
      });
    } catch (e: any) {
      await addCoachMessage({
        id: `m_${Date.now()}_e`,
        role: "assistant",
        content: `Sorry — I couldn't reach the coaching service. ${e.message ?? ""}`,
        created_at: new Date().toISOString(),
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }} keyboardVerticalOffset={Platform.OS === "ios" ? 60 : 0}>
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, flex: 1 }}>
            <View style={styles.coachAvatar}>
              <Ionicons name="flash" size={20} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <H2>Coach Stride</H2>
              <Caption color={colors.success}>● Online · Adaptive AI</Caption>
            </View>
          </View>
          {coachMessages.length > 0 && (
            <Pressable onPress={clearCoachMessages} style={styles.iconBtn} testID="coach-clear">
              <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
            </Pressable>
          )}
        </View>

        <ScrollView ref={scrollRef} contentContainerStyle={styles.messages} keyboardShouldPersistTaps="handled">
          {coachMessages.length === 0 && (
            <View style={{ paddingVertical: spacing.lg }}>
              <Card>
                <Body style={{ lineHeight: 22 }}>
                  Hey {profile?.name?.split(" ")[0] ?? "runner"} — I'm Coach Stride, your AI coach. Ask me anything: pacing, recovery, nutrition, race-day strategy, or how to handle that one nagging knee.
                </Body>
              </Card>
              <Caption style={{ marginTop: spacing.lg, marginBottom: spacing.sm, color: colors.textMuted, ...typography.micro, letterSpacing: 1 }}>SUGGESTIONS</Caption>
              <View style={{ gap: spacing.sm }}>
                {SUGGESTIONS.map((s) => (
                  <Pressable key={s} onPress={() => send(s)} style={styles.suggestion} testID={`coach-suggestion-${s.slice(0, 10)}`}>
                    <Body style={{ flex: 1 }}>{s}</Body>
                    <Ionicons name="arrow-up-circle-outline" size={20} color={colors.orange} />
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {coachMessages.map((m) => (
            <View key={m.id} style={[styles.bubbleWrap, m.role === "user" ? { alignItems: "flex-end" } : { alignItems: "flex-start" }]}>
              <View style={[styles.bubble, m.role === "user" ? styles.bubbleUser : styles.bubbleCoach]}>
                <Body style={{ color: m.role === "user" ? "#fff" : colors.text, lineHeight: 21 }}>{m.content}</Body>
              </View>
            </View>
          ))}

          {sending && (
            <View style={{ alignItems: "flex-start" }}>
              <View style={[styles.bubble, styles.bubbleCoach, { flexDirection: "row", gap: 6 }]}>
                <ActivityIndicator size="small" color={colors.orange} />
                <Caption color={colors.textMuted}>Coach Stride is thinking…</Caption>
              </View>
            </View>
          )}
        </ScrollView>

        {/* Input */}
        <View style={styles.inputBar}>
          <TextInput
            style={styles.textInput}
            placeholder="Message Coach Stride…"
            placeholderTextColor={colors.textDim}
            value={input}
            onChangeText={setInput}
            multiline
            testID="coach-input"
            onSubmitEditing={() => send(input)}
            blurOnSubmit
          />
          <Pressable
            onPress={() => send(input)}
            disabled={!input.trim() || sending}
            style={[styles.sendBtn, (!input.trim() || sending) && { opacity: 0.4 }]}
            testID="coach-send"
          >
            <Ionicons name="arrow-up" size={20} color="#fff" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.bgElevated,
  },
  coachAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.orange, alignItems: "center", justifyContent: "center" },
  iconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border },
  messages: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.lg },
  suggestion: {
    backgroundColor: colors.surface, padding: spacing.md, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border, flexDirection: "row", alignItems: "center", gap: spacing.sm,
  },
  bubbleWrap: { width: "100%" },
  bubble: { padding: spacing.md, borderRadius: radius.lg, maxWidth: "85%" },
  bubbleUser: { backgroundColor: colors.orange, borderBottomRightRadius: 4 },
  bubbleCoach: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderBottomLeftRadius: 4 },
  inputBar: {
    flexDirection: "row", padding: spacing.md, gap: spacing.sm,
    borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.bgElevated, alignItems: "flex-end",
  },
  textInput: {
    flex: 1, color: colors.text, backgroundColor: colors.surface,
    paddingHorizontal: spacing.md, paddingVertical: 10, borderRadius: 24,
    borderWidth: 1, borderColor: colors.border, maxHeight: 120, fontSize: 15,
  },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.orange, alignItems: "center", justifyContent: "center" },
});
