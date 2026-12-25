// Touch a task: its 25-minute pomodoro starts. If a round for something else is going, it asks first,
// so a touch by accident never costs you a round.
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { PrimaryButton, SecondaryButton, Sheet } from '@/components/ui';
import { useFocus } from '@/data/focus';
import { selectPomos, useStore } from '@/data/store';
import { colors, font } from '@/theme';

function begin(taskId: string | null) {
  const f = useFocus.getState();
  if (f.mode === 'running' || f.mode === 'paused') f.stopEarly(); // the minutes done still count
  f.pickTask(taskId);
  f.start(25);
  router.navigate('/focus');
}

/** Returns a function that starts the pomodoro of a task, and the "switch?" sheet to render once. */
export function useStartPomo() {
  const [next, setNext] = useState<string | null>(null);
  const title = useStore((s) => s.tasks.find((t) => t.id === next)?.title);
  const current = useStore((s) => s.tasks.find((t) => t.id === useFocus.getState().taskId)?.title);

  const start = (taskId: string | null) => {
    const f = useFocus.getState();
    const going = f.mode === 'running' || f.mode === 'paused';
    if (!going) return begin(taskId);
    if (f.taskId === taskId || !taskId) return router.navigate('/focus');
    setNext(taskId);
  };

  const sheet = (
    <Sheet visible={next !== null} onClose={() => setNext(null)}>
      <Text style={styles.title}>A timer is already going{current ? ` for ${current}` : ''}</Text>
      <PrimaryButton
        title="Keep this one"
        onPress={() => {
          setNext(null);
          router.navigate('/focus');
        }}
      />
      <SecondaryButton
        title={`Switch to ${title ?? 'the other task'}`}
        onPress={() => {
          const id = next;
          setNext(null);
          begin(id);
        }}
      />
    </Sheet>
  );
  return { start, sheet };
}

/** How many full pomodoros this task has: "🍅 3". */
export function PomoCount({ taskId, hideZero }: { taskId: string; hideZero?: boolean }) {
  const n = useStore(selectPomos(taskId));
  if (hideZero && n === 0) return null;
  return (
    <Text style={styles.count} accessibilityLabel={`${n} ${n === 1 ? 'pomodoro' : 'pomodoros'} done`}>
      🍅 {n}
    </Text>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: font[800], fontSize: 18, color: colors.text, textAlign: 'center' },
  count: { fontFamily: font[800], fontSize: 14, color: colors.text },
});
