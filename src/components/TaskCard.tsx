// One open task on Today: check circle, emoji + title, tag chip, step bar, "⏱ 2 min".
// Tap the circle: pop + light haptic + 10 points, then it slides into the Done list.
// Tap the card: steps sheet. Tap "⏱ 2 min": Focus in 2-minute mode.
import { router } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

import { ProgressBar } from '@/components/ui';
import { TAGS, type Task } from '@/data/store';
import { stepTick } from '@/lib/feedback';
import { colors, font, radius } from '@/theme';

type Props = { task: Task; onComplete: () => void; onOpen: () => void };

export function TaskCard({ task, onComplete, onOpen }: Props) {
  const reduceMotion = useReducedMotion();
  const [checking, setChecking] = useState(false);
  const pop = useSharedValue(1);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  const doneSteps = task.steps.filter((s) => s.done).length;
  const tag = TAGS[task.tag];

  function onCheck() {
    if (checking) return;
    setChecking(true);
    stepTick();
    if (reduceMotion) return onComplete();
    pop.set(withSequence(withTiming(1.15, { duration: 120 }), withTiming(1, { duration: 140 })));
    setTimeout(onComplete, 320); // let the pop show before the card slides away
  }

  return (
    <Pressable
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`${task.title}. Open steps`}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }]}
    >
      <Pressable
        onPress={onCheck}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: checking }}
        accessibilityLabel={`Mark ${task.title} as done`}
        style={styles.checkArea}
      >
        <Animated.View style={[styles.circle, checking && styles.circleDone, popStyle]}>
          {checking && <Check size={16} color={colors.bg} strokeWidth={3} />}
        </Animated.View>
      </Pressable>

      <View style={styles.body}>
        <View style={styles.topRow}>
          <Text style={styles.emoji}>{task.emoji}</Text>
          <Text style={styles.title} numberOfLines={2}>
            {task.title}
          </Text>
          <Text style={[styles.tag, { color: tag.color }]}>{tag.label}</Text>
        </View>
        <View style={styles.bottomRow}>
          {task.steps.length > 0 ? (
            <>
              <ProgressBar kind="step" value={doneSteps / task.steps.length} style={styles.bar} />
              <Text style={styles.steps}>
                {doneSteps}/{task.steps.length} steps
              </Text>
            </>
          ) : (
            <View style={styles.bar} />
          )}
          <Pressable
            onPress={() => router.navigate({ pathname: '/focus', params: { taskId: task.id, mode: '2' } })}
            accessibilityRole="button"
            accessibilityLabel={`Focus 2 minutes on ${task.title}`}
            hitSlop={7}
            style={({ pressed }) => [styles.twoMin, pressed && { opacity: 0.8 }]}
          >
            <Text style={styles.twoMinText}>⏱ 2 min</Text>
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.card,
    padding: 14,
    paddingLeft: 6,
  },
  checkArea: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  circle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2.5,
    borderColor: colors.ringIdle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleDone: { backgroundColor: colors.green, borderColor: colors.green },
  body: { flex: 1, gap: 8 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  emoji: { fontSize: 22 },
  title: { flex: 1, fontFamily: font[700], fontSize: 16, color: colors.text },
  tag: {
    fontFamily: font[800],
    fontSize: 12,
    backgroundColor: colors.bgDeep,
    paddingVertical: 3,
    paddingHorizontal: 9,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  bottomRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bar: { flex: 1 },
  steps: { fontFamily: font[700], fontSize: 12, color: colors.textMuted },
  twoMin: {
    height: 30,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.line,
    justifyContent: 'center',
  },
  twoMinText: { fontFamily: font[800], fontSize: 12, color: colors.textSoft },
});
