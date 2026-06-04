// Login screen
import React, { useState } from "react";
import { View, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, TextInput, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { colors, spacing, radius, typography } from "@/src/theme";
import { Button, H1, Body, Caption, Muted } from "@/src/components/ui";
import { useAuth } from "@/src/context/AuthContext";

export default function Login() {
  const router = useRouter();
  const { signInWithEmail, signInWithGoogle, supabaseEnabled } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const onLogin = async () => {
    setErr(null);
    if (!email || !password) {
      setErr("Enter email and password");
      return;
    }
    setLoading(true);
    try {
      await signInWithEmail(email.trim(), password);
    } catch (e: any) {
      setErr(e.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const onGoogle = async () => {
    setErr(null);
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (e: any) {
      setErr(e.message || "Google sign-in failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
          <Pressable onPress={() => router.back()} style={styles.back} testID="login-back">
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>

          <View style={{ marginTop: spacing.xl }}>
            <H1>Welcome back</H1>
            <Muted style={{ marginTop: 6 }}>Pick up where you left off.</Muted>
          </View>

          <View style={{ marginTop: spacing.xl, gap: spacing.md }}>
            <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@email.com" keyboardType="email-address" autoCapitalize="none" testID="login-email" />
            <Field label="Password" value={password} onChangeText={setPassword} placeholder="••••••••" secureTextEntry testID="login-password" />
          </View>

          {err && <Caption color={colors.danger} style={{ marginTop: spacing.md }}>{err}</Caption>}

          <View style={{ marginTop: spacing.lg, gap: spacing.sm }}>
            <Button title="Sign In" onPress={onLogin} loading={loading} fullWidth testID="login-submit" />
            <Button title="Continue with Google" variant="secondary" onPress={onGoogle} icon={<Ionicons name="logo-google" size={18} color={colors.text} />} fullWidth testID="login-google" />
          </View>

          <Pressable onPress={() => router.push("/(auth)/signup")} style={{ marginTop: spacing.lg, alignItems: "center" }} testID="login-go-signup">
            <Caption>Don't have an account? <Body style={{ color: colors.orange, fontWeight: "700" }}>Sign up</Body></Caption>
          </Pressable>

          {!supabaseEnabled && (
            <View style={styles.devBanner}>
              <Ionicons name="information-circle-outline" size={14} color={colors.warning} />
              <Caption color={colors.warning} style={{ flex: 1 }}>
                Demo mode: Supabase not configured. Any email/password works locally.
              </Caption>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({ label, testID, ...rest }: any) {
  return (
    <View>
      <Caption style={{ marginBottom: 6, color: colors.textMuted, fontWeight: "600" }}>{label}</Caption>
      <TextInput
        {...rest}
        testID={testID}
        placeholderTextColor={colors.textDim}
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, flexGrow: 1 },
  back: { width: 40, height: 40, justifyContent: "center" },
  input: {
    backgroundColor: colors.surface,
    color: colors.text,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    fontSize: 16,
  },
  devBanner: {
    marginTop: spacing.xl,
    flexDirection: "row",
    gap: 8,
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.warning + "33",
    alignItems: "center",
  },
});
