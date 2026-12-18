// Focus: pick one task, run 25 minutes, watch the plant grow, then take 5.
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { Plant } from '@/components/Plant';
import { StepCheckbox } from '@/components/StepCheckbox';
import { Button } from '@/components/ui/Button';
import { ForestScreen } from '@/components/ui/ForestScreen';
import { GlassCard } from '@/components/ui/GlassCard';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { BREAK_MS, FOCUS_MS, formatClock, plantStage, useFocus, useNow } from '@/data/focus';
import { selectToday, useTasks } from '@/data/tasks';
import { celebrate } from '@/lib/feedback';
import { tokens } from '@/theme/tokens';

export default function FocusScreen() {
  const focus = useFocus();
  const todayTasks = useTasks(useShallow(selectToday));
  const task = useTasks((s) => s.tasks.find((t) => t.id === focus.taskId && t.status !== 'done'));
  const toggleStep = useTasks((s) => s.toggleStep);
  const now = useNow(focus.phase !== 'idle');

  const running = focus.phase !== 'idle' && focus.startedAt != null && focus.endsAt != null;
  const remainingMs = running ? Math.max(0, focus.endsAt! - now) : 0;
  const elapsedMs = running ? Math.max(0, now - focus.startedAt!) : 0;
  const timeUp = running && remainingMs === 0;

  // One celebration buzz when the clock reaches zero.
  const buzzed = useRef(false);
  useEffect(() => {
    if (timeUp && !buzzed.current) celebrate();
    buzzed.current = timeUp;
  }, [timeUp]);

  const nextStep = task?.steps.find((s) => !s.done);
  const stepsLeft = task?.steps.filter((s) => !s.done).length ?? 0;

  const header =
    focus.phase === 'focus'
      ? { eyebrow: timeUp ? 'Round complete' : 'Focusing', subtitle: timeUp ? 'Your plant is in flower.' : 'Only this. Everything else can wait.' }
      : focus.phase === 'break'
        ? { eyebrow: 'Break', subtitle: timeUp ? 'Break is over.' : 'Stretch, drink water, look outside.' }
        : { eyebrow: 'Ready', subtitle: 'One task, one timer, one little plant.' };

  return (
    <ForestScreen>
      <ScreenHeader eyebrow={header.eyebrow} title="Focus" subtitle={header.subtitle} />

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {focus.phase === 'idle' && (
          <>
            {focus.lastMinutes != null && focus.lastMinutes > 0 && (
              <GlassCard style={styles.win}>
                <Text style={styles.winText}>You focused {focus.lastMinutes} min. That counts. 🌱</Text>
                <Button title="Take a 5 min break" variant="soft" onPress={focus.startBreak} />
              </GlassCard>
            )}

            <Text style={styles.label}>What will you work on?</Text>
            <View style={styles.choices}>
              {todayTasks.map((t) => (
                <Choice key={t.id} title={t.title} selected={focus.taskId === t.id} onPress={() => focus.pickTask(t.id)} />
              ))}
              <Choice title="Just focus (no task)" selected={!task} onPress={() => focus.pickTask(null)} />
            </View>
            {todayTasks.length === 0 && (
              <Pressable onPress={() => router.navigate('/today')} accessibilityRole="link">
                <Text style={styles.hint}>No tasks picked for today yet. Pick some on Today →</Text>
              </Pressable>
            )}

            <Button title="Start 25 min" onPress={focus.start} style={styles.start} />
          </>
        )}

        {running && (
          <>
            <View style={styles.plantWrap}>
              <Plant
                size={210}
                stage={focus.phase === 'focus' ? plantStage(elapsedMs) : 3}
                remaining={remainingMs / (focus.endsAt! - focus.startedAt! || (focus.phase === 'focus' ? FOCUS_MS : BREAK_MS))}
              />
            </View>
            <Text style={styles.clock} accessibilityLabel={`${Math.ceil(remainingMs / 60_000)} minutes left`}>
              {formatClock(remainingMs)}
            </Text>

            {focus.phase === 'focus' && task && (
              <GlassCard style={styles.taskCard}>
                <Text style={styles.taskTitle}>{task.title}</Text>
                {nextStep ? (
                  <>
                    <Text style={styles.nextLabel}>
                      Next tiny step{stepsLeft > 1 ? ` · ${stepsLeft} left` : ''}
                    </Text>
                    <StepCheckbox key={nextStep.id} title={nextStep.title} done={false} large onToggle={() => toggleStep(task.id, nextStep.id)} />
                  </>
                ) : (
                  <Text style={styles.nextLabel}>
                    {task.steps.length ? 'All steps done! 🎉' : 'No steps yet. Just start anywhere.'}
                  </Text>
                )}
              </GlassCard>
            )}

            <View style={styles.actions}>
              {focus.phase === 'focus' && timeUp && (
                <Button
                  title="5 min break"
                  accessibilityLabel="Take a 5 minute break"
                  onPress={() => {
                    focus.finish();
                    focus.startBreak();
                  }}
                  style={styles.action}
                />
              )}
              {focus.phase === 'focus' && (
                <Button title="+10 min" variant="soft" onPress={focus.addTen} accessibilityLabel="Add 10 minutes" style={styles.action} />
              )}
              {focus.phase === 'focus' && (
                <Button title="Done" variant={timeUp ? 'soft' : 'primary'} onPress={focus.finish} accessibilityLabel="End this focus round" style={styles.action} />
              )}
              {focus.phase === 'break' &&
                (timeUp ? (
                  <>
                    <Button title="Another 25 min" onPress={focus.start} style={styles.action} />
                    <Button title="Not now" variant="soft" onPress={focus.stop} style={styles.action} />
                  </>
                ) : (
                  <Button title="Skip break" variant="soft" onPress={focus.stop} style={styles.action} />
                ))}
            </View>
          </>
        )}
      </ScrollView>
    </ForestScreen>
  );
}

function Choice({ title, selected, onPress }: { title: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={({ pressed }) => [styles.choice, selected && styles.choiceSelected, pressed && { opacity: 0.85 }]}
    >
      <View style={[styles.radio, selected && styles.radioSelected]} />
      <Text style={styles.choiceText}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { gap: 12, paddingBottom: tokens.space * 2 },
  win: { gap: 12 },
  winText: { fontFamily: tokens.font.bold, fontSize: 17, color: tokens.text },
  label: { fontFamily: tokens.font.bold, fontSize: 16, color: tokens.muted },
  choices: { gap: 8 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 22,
    backgroundColor: tokens.glass,
    borderWidth: 1,
    borderColor: tokens.glassBorder,
  },
  choiceSelected: { borderColor: tokens.glow, backgroundColor: 'rgba(155, 196, 106, 0.12)' },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: tokens.muted },
  radioSelected: { borderColor: tokens.glow, backgroundColor: tokens.glow, boxShadow: `0px 0px 8px ${tokens.glow}` },
  choiceText: { flex: 1, fontFamily: tokens.font.semibold, fontSize: 16, color: tokens.text },
  hint: { fontFamily: tokens.font.semibold, fontSize: 15, color: tokens.accent, textAlign: 'center' },
  start: { marginTop: 8, paddingVertical: 16 },
  plantWrap: { alignItems: 'center', marginTop: 4 },
  clock: {
    fontFamily: tokens.font.black,
    fontSize: 56,
    color: tokens.text,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
    marginTop: -4,
  },
  taskCard: { gap: 10 },
  taskTitle: { fontFamily: tokens.font.black, fontSize: 20, color: tokens.text },
  nextLabel: { fontFamily: tokens.font.semibold, fontSize: 14, color: tokens.glow },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  action: { flexGrow: 1, flexBasis: 120 },
});
