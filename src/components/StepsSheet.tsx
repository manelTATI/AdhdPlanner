// Bottom sheet with a task's steps. Ticking a step gives +2 points and moves its bar.
import { Check, Sparkles, Trash2 } from '@/components/icons';
import { useState } from 'react';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ProgressBar, Sheet } from '@/components/ui';
import { useStore } from '@/data/store';
import { useSplit } from '@/data/useSplit';
import { stepTick } from '@/lib/feedback';
import { colors, font } from '@/theme';

export function StepsSheet({ taskId, onClose, onAllDone }: { taskId: string | null; onClose: () => void; onAllDone: (taskId: string) => void }) {
  const task = useStore((s) => s.tasks.find((t) => t.id === taskId));
  const toggleStep = useStore((s) => s.toggleStep);
  const addSteps = useStore((s) => s.addSteps);
  const done = task?.steps.filter((s) => s.done).length ?? 0;
  const removeTask = useStore((s) => s.removeTask);
  const { split, splitting } = useSplit();
  // The first tap asks, the second one deletes.
  const [askDelete, setAskDelete] = useState<string | null>(null);
  const asking = task != null && askDelete === task.id;

  const close = () => {
    setAskDelete(null);
    onClose();
  };

  const splitIt = () => {
    if (!task) return;
    const id = task.id;
    void split(task.title, task.tag, (step) => addSteps(id, [step]));
  };

  return (
    <Sheet visible={!!task} onClose={close}>
      {task && (
        <>
          <View style={styles.header}>
            <Text style={styles.emoji}>{task.emoji}</Text>
            <Text style={styles.title}>{task.title}</Text>
          </View>
          {task.steps.length > 0 ? (
            <>
              <View style={styles.progressRow}>
                <ProgressBar kind="step" value={done / task.steps.length} style={{ flex: 1 }} />
                <Text style={styles.count}>
                  {done}/{task.steps.length} steps
                </Text>
              </View>
              {task.steps.map((step) => (
                <Animated.View key={step.id} entering={FadeIn.duration(250)}>
                  <Pressable
                    onPress={() => {
                      if (!step.done) stepTick();
                      toggleStep(task.id, step.id);
                      // That was the last open step: the whole task is done. Close first, so you see it happen.
                      if (!step.done && done + 1 === task.steps.length && !task.doneAt) {
                        close();
                        onAllDone(task.id);
                      }
                    }}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: step.done }}
                    accessibilityLabel={step.title}
                    style={({ pressed }) => [styles.step, pressed && { opacity: 0.85 }]}
                  >
                    <View style={[styles.circle, step.done && styles.circleDone]}>
                      {step.done && <Check size={13} color={colors.bg} strokeWidth={3} />}
                    </View>
                    <Text style={[styles.stepText, step.done && styles.stepDone]}>{step.title}</Text>
                  </Pressable>
                </Animated.View>
              ))}
            </>
          ) : (
            <Text style={styles.empty}>No steps for this one yet. Want Mochi to split it?</Text>
          )}
          {!task.doneAt && (
            <Pressable
              onPress={splitIt}
              disabled={splitting}
              accessibilityRole="button"
              accessibilityState={{ busy: splitting }}
              hitSlop={4}
              style={({ pressed }) => [styles.split, (pressed || splitting) && { opacity: 0.7 }]}
            >
              <Sparkles size={16} color={colors.yellow} strokeWidth={2.2} />
              <Text style={styles.splitText}>{splitting ? 'Mochi is thinking…' : 'Split it'}</Text>
            </Pressable>
          )}
          <Pressable
            onPress={() => {
              if (!asking) return setAskDelete(task.id);
              removeTask(task.id);
              close();
            }}
            accessibilityRole="button"
            style={({ pressed }) => [styles.remove, pressed && { opacity: 0.85 }]}
          >
            <Trash2 size={16} color={colors.textSoft} strokeWidth={2.2} />
            <Text style={styles.removeText}>{asking ? 'Tap again to delete' : 'Delete task'}</Text>
          </Pressable>
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  emoji: { fontSize: 26 },
  title: { flex: 1, fontFamily: font[800], fontSize: 18, color: colors.text },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  count: { fontFamily: font[700], fontSize: 12, color: colors.textMuted },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    backgroundColor: colors.bgDeep,
    borderRadius: 12,
    padding: 12,
  },
  circle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2.5,
    borderColor: colors.ringIdle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleDone: { backgroundColor: colors.green, borderColor: colors.green },
  stepText: { flex: 1, fontFamily: font[600], fontSize: 15, color: colors.text },
  stepDone: { color: colors.textMuted, textDecorationLine: 'line-through' },
  empty: { fontFamily: font[600], fontSize: 15, color: colors.textSoft },
  split: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: colors.line,
  },
  remove: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 44 },
  removeText: { fontFamily: font[700], fontSize: 14, color: colors.textSoft },
  splitText: { fontFamily: font[800], fontSize: 14, color: colors.yellow },
});
