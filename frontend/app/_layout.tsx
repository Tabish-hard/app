import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";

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
    <SafeAreaProvider>
      <AuthProvider>
        <AppDataProvider>
          <StatusBar style="light" />
          <RouteGuard />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#0A0A0B" } }} />
        </AppDataProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
