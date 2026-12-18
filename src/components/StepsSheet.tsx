// Bottom sheet with a task's steps. Ticking a step gives +2 points and moves its bar.
import { Check } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ProgressBar, Sheet } from '@/components/ui';
import { useStore } from '@/data/store';
import { stepTick } from '@/lib/feedback';
import { colors, font } from '@/theme';

export function StepsSheet({ taskId, onClose }: { taskId: string | null; onClose: () => void }) {
  const task = useStore((s) => s.tasks.find((t) => t.id === taskId));
  const toggleStep = useStore((s) => s.toggleStep);
  const done = task?.steps.filter((s) => s.done).length ?? 0;

  return (
    <Sheet visible={!!task} onClose={onClose}>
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
                <Pressable
                  key={step.id}
                  onPress={() => {
                    if (!step.done) stepTick();
                    toggleStep(task.id, step.id);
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
              ))}
            </>
          ) : (
            <Text style={styles.empty}>No steps for this one. Just start anywhere.</Text>
          )}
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
});
