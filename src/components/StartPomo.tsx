// Touch a task: its 25-minute pomodoro starts. If a round for something else is going, it asks first,
// so a touch by accident never costs you a round.
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { PrimaryButton, SecondaryButton, Sheet } from '@/components/ui';
import { workLabel } from '@/data/calendar';
import { useFocus } from '@/data/focus';
import { selectPomos, useStore } from '@/data/store';
import { colors, font } from '@/theme';

type Work = { taskId: string | null; itemId: string | null };

function begin({ taskId, itemId }: Work) {
  const f = useFocus.getState();
  if (f.mode === 'running' || f.mode === 'paused') f.stopEarly(); // the minutes done still count
  f.pickTask(taskId, itemId);
  f.start(25);
  router.navigate('/focus');
}

/** Returns a function that starts the pomodoro of a task (or of a calendar entry without one), and the "switch?" sheet to render once. */
export function useStartPomo() {
  const [next, setNext] = useState<Work | null>(null);
  const title = useStore((s) => next && workLabel(s, next.taskId, next.itemId));
  const going = useFocus();
  const current = useStore((s) => workLabel(s, going.taskId, going.itemId));

  const start = (taskId: string | null, itemId: string | null = null) => {
    const f = useFocus.getState();
    const work = { taskId, itemId };
    if (f.mode !== 'running' && f.mode !== 'paused') return begin(work);
    if ((f.taskId === taskId && f.itemId === itemId) || (!taskId && !itemId)) return router.navigate('/focus');
    setNext(work);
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
          setNext(null);
          if (next) begin(next);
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
