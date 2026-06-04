import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Platform, View, StyleSheet } from "react-native";

import { useIconFonts } from "@/src/hooks/use-icon-fonts";
import { AuthProvider, useAuth } from "@/src/context/AuthContext";
import { AppDataProvider } from "@/src/context/AppDataContext";

SplashScreen.preventAutoHideAsync();

function RouteGuard() {
  const { ready, user, profile } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (!ready) return;
    const first = segments[0];
    const inAuth = first === "(auth)";
    const inOnboarding = first === "(onboarding)";
    const inTabs = first === "(tabs)";

    if (!user) {
      if (inTabs || inOnboarding) router.replace("/");
      return;
    }
    // Logged in
    if (!profile?.onboarded) {
      if (!inOnboarding) router.replace("/(onboarding)");
      return;
    }
    if (inAuth || segments.length === 0 || first === undefined) {
      router.replace("/(tabs)/dashboard");
    }
  }, [ready, user, profile, segments, router]);

  return null;
}

export default function RootLayout() {
  const [loaded, error] = useIconFonts();

  useEffect(() => {
    if (loaded || error) {
      SplashScreen.hideAsync();
    }
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <View style={webStyles.root}>
      <SafeAreaProvider>
        <AuthProvider>
          <AppDataProvider>
            <StatusBar style="light" />
            <RouteGuard />
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#0A0A0B" } }} />
          </AppDataProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </View>
  );
}

const webStyles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#000",
    ...(Platform.OS === "web"
      ? ({
          maxWidth: 500,
          width: "100%",
          marginHorizontal: "auto",
          minHeight: "100vh",
          boxShadow: "0 0 60px rgba(255,90,31,0.08)",
        } as any)
      : null),
  },
});
