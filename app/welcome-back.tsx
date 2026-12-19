// Welcome back: shown instead of Today after 2+ days away. Never says how long.
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MochiAvatar } from '@/components/MochiAvatar';
import { MovingBackground } from '@/components/MovingBackground';
import { PrimaryButton } from '@/components/ui';
import { useStore, type Task } from '@/data/store';
import { colors, font } from '@/theme';

export default function WelcomeBack() {
  const insets = useSafeAreaInsets();
  // The task that was on Today most recently, from the ones that just moved to Someday.
  const firstOpen = useStore((s) =>
    s.tasks.filter((t) => !t.doneAt && s.justMoved.includes(t.id)).reduce<Task | null>((a, b) => (a && a.sortOrder > b.sortOrder ? a : b), null),
  );
  const addTask = useStore((s) => s.addTask);

  // Mochi gently waves (tilts −6° to 6°).
  const reduceMotion = useReducedMotion();
  const tilt = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    tilt.set(withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.ease) }), -1, true));
  }, [reduceMotion, tilt]);
  const waveStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${-6 + tilt.value * 12}deg` }] }));

  const picks = [
    firstOpen && {
      emoji: '⏱️',
      label: `2 minutes on ${firstOpen.title}`,
      onPress: () => router.replace({ pathname: '/focus', params: { taskId: firstOpen.id, mode: '2' } }),
    },
    {
      emoji: '💧',
      label: 'Drink a glass of water',
      onPress: () => {
        addTask({ title: 'Drink a glass of water', emoji: '💧', tag: 'easy', steps: [], list: 'today' });
        router.replace('/');
      },
    },
    { emoji: '💭', label: 'Empty your head in Brain dump', onPress: () => router.replace('/brain-dump') },
  ].filter((p): p is { emoji: string; label: string; onPress: () => void } => !!p);

  return (
    <View style={styles.screen}>
      <MovingBackground />
      <View style={[styles.inner, { paddingTop: insets.top + 90, paddingBottom: insets.bottom + 48 }]}>
        <View style={styles.center}>
          <Animated.View style={waveStyle}>
            <MochiAvatar size={128} circle={150} style={styles.glow} />
          </Animated.View>
          <Text style={styles.title} accessibilityRole="header">
            Welcome back 💚
          </Text>
          <Text style={styles.subtitle}>Good to see you. Let&apos;s pick one small thing, that&apos;s all.</Text>
        </View>

        <View style={styles.picks}>
          <Text style={styles.label}>Easy picks</Text>
          {picks.map((p) => (
            <Pressable key={p.label} onPress={p.onPress} accessibilityRole="button" style={({ pressed }) => [styles.pick, pressed && { opacity: 0.85 }]}>
              <Text style={styles.pickEmoji}>{p.emoji}</Text>
              <Text style={styles.pickText} numberOfLines={1}>
                {p.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.spacer} />
        <PrimaryButton title="Start fresh" onPress={() => router.replace('/')} style={styles.start} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  inner: { flex: 1, paddingHorizontal: 28, gap: 18 },
  center: { alignItems: 'center', gap: 18 },
  glow: { boxShadow: '0px 0px 60px rgba(242,166,90,0.45)' },
  title: { fontFamily: font[800], fontSize: 32, color: colors.text, textAlign: 'center' },
  subtitle: { fontFamily: font[400], fontSize: 17, color: colors.textSoft, textAlign: 'center', maxWidth: 300 },
  picks: { gap: 10, marginTop: 8 },
  label: { fontFamily: font[700], fontSize: 14, color: colors.textMuted },
  pick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 56,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  pickEmoji: { fontSize: 22 },
  pickText: { flex: 1, fontFamily: font[700], fontSize: 16, color: colors.text },
  spacer: { flex: 1 },
  start: { height: 58 },
});
