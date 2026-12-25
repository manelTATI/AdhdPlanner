// One open task on Today: check circle, emoji + title, tag chip, step bar, "⏱ 2 min".
// Tap the circle: pop + light haptic + 10 points, then it slides into the Done list.
// Tap the card: its 25-minute pomodoro starts. 🍅 = pomodoros done. Tap "Steps": steps sheet. Tap "⏱ 2 min": Focus in 2-minute mode.
import { router } from 'expo-router';
import { Check } from '@/components/icons';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

import { PomoCount } from '@/components/StartPomo';
import { ProgressBar } from '@/components/ui';
import { TAGS, type Task } from '@/data/store';
import { colors, font, radius } from '@/theme';

type Props = {
  task: Task;
  /** The task is being finished: pop and fill the circle. */
  finishing: boolean;
  onCheck: () => void;
  /** Start its pomodoro. */
  onStart: () => void;
  onOpenSteps: () => void;
  onLongPress: () => void;
};

export function TaskCard({ task, finishing, onCheck, onStart, onOpenSteps, onLongPress }: Props) {
  const reduceMotion = useReducedMotion();
  const pop = useSharedValue(1);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  const doneSteps = task.steps.filter((s) => s.done).length;
  const tag = TAGS[task.tag];

  useEffect(() => {
    if (finishing && !reduceMotion) pop.set(withSequence(withTiming(1.15, { duration: 120 }), withTiming(1, { duration: 140 })));
  }, [finishing, pop, reduceMotion]);

  return (
    <Pressable
      onPress={onStart}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={`${task.title}. Start a pomodoro`}
      accessibilityHint="Hold to move it to Someday"
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }]}
    >
      <Pressable
        onPress={onCheck}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: finishing }}
        accessibilityLabel={`Mark ${task.title} as done`}
        style={styles.checkArea}
      >
        <Animated.View style={[styles.circle, finishing && styles.circleDone, popStyle]}>
          {finishing && <Check size={16} color={colors.bg} strokeWidth={3} />}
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
          <PomoCount taskId={task.id} />
          {task.steps.length > 0 ? <ProgressBar kind="step" value={doneSteps / task.steps.length} style={styles.bar} /> : <View style={styles.bar} />}
          <Pressable
            onPress={onOpenSteps}
            accessibilityRole="button"
            accessibilityLabel={`Steps of ${task.title}`}
            hitSlop={7}
            style={({ pressed }) => [styles.twoMin, pressed && { opacity: 0.8 }]}
          >
            <Text style={styles.twoMinText}>Steps{task.steps.length > 0 ? ` ${doneSteps}/${task.steps.length}` : ''}</Text>
          </Pressable>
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
    userSelect: 'none', // holding a card must not select its text on web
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
