// One task on the Today screen: its steps (tick them off), a box to add a step,
// and two ways out: "Done" or "Not today" (back to Brain dump, nothing lost).
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { GlassCard } from '@/components/ui/GlassCard';
import { MAX_TITLE_LENGTH, useTasks, type Task } from '@/data/tasks';
import { keepFocusOnSubmit } from '@/lib/keepFocus';
import { tokens } from '@/theme/tokens';

export function TodayTaskCard({ task }: { task: Task }) {
  const [draft, setDraft] = useState('');
  const [focused, setFocused] = useState(false);
  const addStep = useTasks((s) => s.addStep);
  const toggleStep = useTasks((s) => s.toggleStep);
  const deleteStep = useTasks((s) => s.deleteStep);
  const completeTask = useTasks((s) => s.completeTask);
  const notToday = useTasks((s) => s.notToday);

  const doneCount = task.steps.filter((st) => st.done).length;

  function onAddStep() {
    addStep(task.id, draft);
    setDraft('');
  }

  return (
    <GlassCard style={styles.card}>
      <Text style={styles.title}>{task.title}</Text>
      {task.steps.length > 0 && (
        <Text style={styles.progress}>
          {doneCount} of {task.steps.length} steps
        </Text>
      )}

      <View style={styles.steps}>
        {task.steps.map((step) => (
          <View key={step.id} style={styles.stepRow}>
            <Pressable
              onPress={() => toggleStep(task.id, step.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: step.done }}
              accessibilityLabel={step.title}
              hitSlop={8}
              style={styles.stepMain}
            >
              <View style={[styles.box, step.done && styles.boxDone]}>
                {step.done && <Text style={styles.tick}>✓</Text>}
              </View>
              <Text style={[styles.stepText, step.done && styles.stepTextDone]}>{step.title}</Text>
            </Pressable>
            <Pressable
              onPress={() => deleteStep(task.id, step.id)}
              accessibilityRole="button"
              accessibilityLabel={`Delete step ${step.title}`}
              hitSlop={12}
            >
              <Text style={styles.remove}>×</Text>
            </Pressable>
          </View>
        ))}
      </View>

      <TextInput
        style={[styles.input, focused && styles.inputFocused]}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        value={draft}
        onChangeText={setDraft}
        onSubmitEditing={onAddStep}
        {...keepFocusOnSubmit}
        placeholder={task.steps.length ? 'Add another step' : 'Tiny first step? Press Enter'}
        placeholderTextColor={tokens.muted}
        maxLength={MAX_TITLE_LENGTH}
        returnKeyType="done"
      />

      <View style={styles.actions}>
        <Button title="Done ✓" onPress={() => completeTask(task.id)} style={styles.action} />
        <Button
          title="Not today"
          variant="soft"
          onPress={() => notToday(task.id)}
          accessibilityLabel={`Not today: move ${task.title} back to Brain dump`}
          style={styles.action}
        />
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  title: { fontFamily: tokens.font.black, fontSize: 20, color: tokens.text },
  progress: { fontFamily: tokens.font.semibold, fontSize: 14, color: tokens.glow, marginTop: -6 },
  steps: { gap: 8 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 36 },
  box: {
    width: 26,
    height: 26,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: tokens.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxDone: { backgroundColor: tokens.glow, borderColor: tokens.glow },
  tick: { color: tokens.bgBottom, fontFamily: tokens.font.black, fontSize: 15 },
  stepText: { flex: 1, fontFamily: tokens.font.semibold, fontSize: 16, color: tokens.text },
  stepTextDone: { color: tokens.muted, textDecorationLine: 'line-through' },
  remove: { fontSize: 20, color: tokens.muted, fontFamily: tokens.font.bold },
  input: {
    backgroundColor: 'rgba(0,0,0,0.15)',
    borderWidth: 1,
    borderColor: 'transparent',
    outlineWidth: 0, // web: use our own glow instead of the browser outline
    borderRadius: 18,
    paddingVertical: 10,
    paddingHorizontal: 16,
    fontSize: 15,
    fontFamily: tokens.font.semibold,
    color: tokens.text,
  },
  inputFocused: { borderColor: tokens.glow },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  action: { flex: 1 },
});
