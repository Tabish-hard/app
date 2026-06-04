// Bottom tabs layout
import React from "react";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "@/src/theme";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const HomeIcon = ({ color, size }: any) => <Ionicons name="home" size={size} color={color} />;
const PlanIcon = ({ color, size }: any) => <Ionicons name="calendar" size={size} color={color} />;
const CoachIcon = ({ color, size }: any) => <Ionicons name="chatbubbles" size={size} color={color} />;
const ProfileIcon = ({ color, size }: any) => <Ionicons name="person" size={size} color={color} />;
const LogIcon = () => (
  <View style={{
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.orange,
    alignItems: "center", justifyContent: "center", marginTop: -10,
  }}>
    <Ionicons name="add" size={26} color="#fff" />
  </View>
);

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.bgElevated,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom + 6,
          paddingTop: 6,
        },
        tabBarActiveTintColor: colors.orange,
        tabBarInactiveTintColor: colors.textDim,
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      <Tabs.Screen name="dashboard" options={{ title: "Today", tabBarIcon: HomeIcon }} />
      <Tabs.Screen name="training" options={{ title: "Plan", tabBarIcon: PlanIcon }} />
      <Tabs.Screen name="log" options={{ title: "Log Run", tabBarIcon: LogIcon }} />
      <Tabs.Screen name="coach" options={{ title: "Coach", tabBarIcon: CoachIcon }} />
      <Tabs.Screen name="profile" options={{ title: "You", tabBarIcon: ProfileIcon }} />
    </Tabs>
  );
}
