// "Where do I start?": Mochi picks one open task and a tiny first step. You decide what happens next.
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { MochiAvatar } from '@/components/MochiAvatar';
import { PrimaryButton, SecondaryButton, Sheet } from '@/components/ui';
import { selectOpenToday, useStore, type Task } from '@/data/store';
import { MochiError, NAP_TEXT, REFUSAL_TEXT, whereToStart } from '@/services/ai';
import { colors, font } from '@/theme';

type Pick = { task: Task; firstStep: string; reason: string };

const MESSAGES = {
  offline: 'Mochi is napping offline 😴 Try the smallest task on your list for 2 minutes?',
  login: 'Log in on the Me tab so Mochi can help you pick 🐾',
  limit: NAP_TEXT,
  refusal: REFUSAL_TEXT,
  error: 'Mochi got a little tangled 🐾 Try again in a moment.',
} as const;

function timeOfDay(h = new Date().getHours()) {
  if (h < 5) return 'night';
  if (h < 12) return 'morning';
  if (h < 18) return 'afternoon';
  return 'evening';
}

/** Returns a function that opens the sheet, and the sheet itself to render once. */
export function useStartSheet() {
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pick, setPick] = useState<Pick | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const asked = useRef<string[]>([]);
  const run = useRef(0);

  async function ask(avoid: string[]) {
    const s = useStore.getState();
    const open = selectOpenToday(s);
    setPick(null);
    setMessage(null);
    if (!open.length) {
      setMessage('Nothing on Today yet. Add one small thing first 🐾');
      return;
    }
    const id = ++run.current;
    setLoading(true);
    try {
      const lastMood = s.moods[s.moods.length - 1]?.mood ?? null;
      const out = await whereToStart({
        tasks: open.map((t) => ({ id: t.id, title: t.title, steps: t.steps.map((st) => ({ text: st.title, done: st.done })) })),
        timeOfDay: timeOfDay(),
        mood: lastMood,
        avoid: avoid.length < open.length ? avoid : [],
      });
      if (id !== run.current) return;
      // Use the task Mochi named; if it is not there, the first one not picked yet.
      const task = open.find((t) => t.id === out.taskId) ?? open.find((t) => !avoid.includes(t.id)) ?? open[0];
      asked.current = [...asked.current, task.id];
      setPick({ task, firstStep: out.firstStep, reason: out.reason });
    } catch (e) {
      if (id === run.current) setMessage(MESSAGES[e instanceof MochiError ? e.kind : 'error']);
    } finally {
      if (id === run.current) setLoading(false);
    }
  }

  const open = () => {
    asked.current = [];
    setVisible(true);
    void ask([]);
  };
  const close = () => {
    run.current++;
    setVisible(false);
    setLoading(false);
  };
  const twoMinutes = () => {
    if (!pick) return;
    close();
    router.navigate({ pathname: '/focus', params: { mode: '2', taskId: pick.task.id } });
  };

  const sheet = (
    <Sheet visible={visible} onClose={close}>
      <View style={styles.top}>
        <MochiAvatar size={44} circle={52} mood={loading ? 'thinking' : message === NAP_TEXT || message === MESSAGES.offline ? 'sleepy' : 'normal'} />
        <Text style={styles.title}>Where do I start?</Text>
      </View>
      {loading && (
        <View style={styles.loading} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.yellow} />
          <Text style={styles.soft}>Thinking… 🐾</Text>
        </View>
      )}
      {pick && !loading && (
        <Animated.View entering={FadeIn.duration(250)} style={styles.pick} accessibilityLiveRegion="polite">
          <Text style={styles.suggestion}>
            Let&apos;s do{' '}
            <Text style={styles.bold}>
              {pick.task.emoji} {pick.task.title}
            </Text>
            .{pick.firstStep ? ` First step: ${pick.firstStep}` : ''}
          </Text>
          {!!pick.reason && <Text style={styles.soft}>{pick.reason}</Text>}
        </Animated.View>
      )}
      {message && !loading && <Text style={styles.suggestion}>{message}</Text>}
      {pick && !loading && (
        <View style={styles.buttons}>
          <PrimaryButton title="Just 2 minutes" onPress={twoMinutes} />
          <SecondaryButton title="Something else" onPress={() => void ask(asked.current)} />
        </View>
      )}
    </Sheet>
  );

  return { open, sheet };
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontFamily: font[800], fontSize: 20, color: colors.text },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60 },
  pick: { gap: 8 },
  suggestion: { fontFamily: font[600], fontSize: 17, lineHeight: 24, color: colors.text },
  bold: { fontFamily: font[800] },
  soft: { fontFamily: font[600], fontSize: 14, color: colors.textSoft },
  buttons: { gap: 10 },
});
