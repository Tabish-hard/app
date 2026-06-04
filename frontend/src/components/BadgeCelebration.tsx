// Badge unlock celebration — animated modal overlay.
import React, { useEffect } from "react";
import { View, StyleSheet, Pressable, Text, Modal } from "react-native";
import Animated, {
  useSharedValue, useAnimatedStyle, withSpring, withDelay, withSequence, withTiming, withRepeat,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing, radius, typography } from "@/src/theme";
import { getBadgeMeta } from "@/src/lib/utils";

interface Props {
  visible: boolean;
  badgeCodes: string[];
  onClose: () => void;
}

export function BadgeCelebration({ visible, badgeCodes, onClose }: Props) {
  const scale = useSharedValue(0);
  const rotate = useSharedValue(0);
  const glow = useSharedValue(0);

  useEffect(() => {
    if (visible && badgeCodes.length > 0) {
      scale.value = withSpring(1, { damping: 8, stiffness: 100 });
      rotate.value = withSequence(
        withTiming(-15, { duration: 200 }),
        withTiming(15, { duration: 200 }),
        withTiming(0, { duration: 200 })
      );
      glow.value = withRepeat(withTiming(1, { duration: 1200 }), -1, true);
    } else {
      scale.value = 0;
      rotate.value = 0;
      glow.value = 0;
    }
  }, [visible, badgeCodes, scale, rotate, glow]);

  const medalStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { rotate: `${rotate.value}deg` }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: 0.3 + glow.value * 0.4,
    transform: [{ scale: 1 + glow.value * 0.15 }],
  }));

  if (!badgeCodes.length) return null;
  const primary = badgeCodes[0];
  const meta = getBadgeMeta(primary);

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} testID="badge-celebration-backdrop">
        <View style={styles.center} pointerEvents="box-none">
          <View style={styles.confettiLayer} pointerEvents="none">
            {Array.from({ length: 12 }).map((_, i) => (
              <Confetti key={i} delay={i * 60} angle={i * 30} />
            ))}
          </View>
          <Animated.View style={[styles.glow, glowStyle]} />
          <Animated.View style={[styles.medalWrap, medalStyle]}>
            <View style={styles.medalRing}>
              <Ionicons name="medal" size={60} color="#FFF" />
            </View>
          </Animated.View>
          <Text style={styles.unlocked}>BADGE UNLOCKED</Text>
          <Text style={styles.title}>{meta?.title ?? primary}</Text>
          <Text style={styles.desc}>{meta?.desc ?? ""}</Text>
          {badgeCodes.length > 1 && (
            <Text style={styles.extra}>+ {badgeCodes.length - 1} more badge{badgeCodes.length > 2 ? "s" : ""}</Text>
          )}
          <Pressable onPress={onClose} style={styles.cta} testID="badge-celebration-close">
            <Text style={styles.ctaText}>Awesome!</Text>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
}

function Confetti({ delay, angle }: { delay: number; angle: number }) {
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    const rad = (angle * Math.PI) / 180;
    const dist = 180;
    tx.value = withDelay(delay, withTiming(Math.cos(rad) * dist, { duration: 900 }));
    ty.value = withDelay(delay, withTiming(Math.sin(rad) * dist, { duration: 900 }));
    opacity.value = withDelay(delay, withSequence(
      withTiming(1, { duration: 100 }),
      withTiming(0, { duration: 800 })
    ));
  }, [delay, angle, tx, ty, opacity]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }],
    opacity: opacity.value,
  }));

  const colorsArr = [colors.orange, colors.orangeBright, colors.warning, "#fff", colors.info];
  const color = colorsArr[angle % colorsArr.length];

  return <Animated.View style={[styles.confettiDot, style, { backgroundColor: color }]} />;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.85)", alignItems: "center", justifyContent: "center" },
  center: { alignItems: "center", padding: spacing.xl },
  confettiLayer: { position: "absolute", width: 1, height: 1, alignItems: "center", justifyContent: "center" },
  confettiDot: { position: "absolute", width: 10, height: 10, borderRadius: 5 },
  glow: {
    position: "absolute", width: 200, height: 200, borderRadius: 100,
    backgroundColor: colors.orange,
  },
  medalWrap: { marginBottom: spacing.md },
  medalRing: {
    width: 120, height: 120, borderRadius: 60,
    backgroundColor: colors.orange, alignItems: "center", justifyContent: "center",
    borderWidth: 4, borderColor: colors.orangeBright,
    shadowColor: colors.orange, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 1, shadowRadius: 30, elevation: 20,
  },
  unlocked: { ...typography.micro, color: colors.orangeBright, letterSpacing: 2, marginTop: spacing.md },
  title: { ...typography.h1, color: "#fff", marginTop: spacing.sm, textAlign: "center" },
  desc: { color: colors.textMuted, marginTop: spacing.xs, fontSize: 15, textAlign: "center" },
  extra: { color: colors.orange, fontWeight: "700", marginTop: spacing.md, fontSize: 13 },
  cta: {
    marginTop: spacing.xl, paddingVertical: 14, paddingHorizontal: 40,
    backgroundColor: colors.orange, borderRadius: 999,
  },
  ctaText: { color: "#fff", fontWeight: "800", fontSize: 16 },
});
