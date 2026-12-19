// "Where do I start?": Mochi picks one open task and a tiny first step (simple rules, no AI).
// You decide what happens next.
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { MochiAvatar } from '@/components/MochiAvatar';
import { PrimaryButton, SecondaryButton, Sheet } from '@/components/ui';
import { pickStart } from '@/data/mochiBrain';
import { selectOpenToday, useStore, type Task } from '@/data/store';
import { colors, font } from '@/theme';

type Pick = { task: Task; firstStep: string; reason: string };

/** Returns a function that opens the sheet, and the sheet itself to render once. */
export function useStartSheet() {
  const [visible, setVisible] = useState(false);
  const [pick, setPick] = useState<Pick | null>(null);
  const asked = useRef<string[]>([]);

  function choose() {
    const s = useStore.getState();
    const open = selectOpenToday(s);
    if (asked.current.length >= open.length) asked.current = []; // seen them all: start over
    const out = pickStart(
      open.map((t) => ({ id: t.id, title: t.title, steps: t.steps })),
      { avoid: asked.current, hour: new Date().getHours(), mood: s.moods[s.moods.length - 1]?.mood ?? null },
    );
    const task = out && open.find((t) => t.id === out.taskId);
    if (!out || !task) return setPick(null);
    asked.current = [...asked.current, task.id];
    setPick({ task, firstStep: out.firstStep, reason: out.reason });
  }

  const open = () => {
    asked.current = [];
    choose();
    setVisible(true);
  };
  const close = () => setVisible(false);
  const twoMinutes = () => {
    if (!pick) return;
    close();
    router.navigate({ pathname: '/focus', params: { mode: '2', taskId: pick.task.id } });
  };
  const several = useStore((s) => selectOpenToday(s).length > 1);

  const sheet = (
    <Sheet visible={visible} onClose={close}>
      <View style={styles.top}>
        <MochiAvatar size={44} circle={52} />
        <Text style={styles.title}>Where do I start?</Text>
      </View>
      {pick ? (
        <>
          <Animated.View key={pick.task.id} entering={FadeIn.duration(250)} style={styles.pick} accessibilityLiveRegion="polite">
            <Text style={styles.suggestion}>
              Let&apos;s do{' '}
              <Text style={styles.bold}>
                {pick.task.emoji} {pick.task.title}
              </Text>
              . First step: {pick.firstStep}
            </Text>
            <Text style={styles.soft}>{pick.reason}</Text>
          </Animated.View>
          <View style={styles.buttons}>
            <PrimaryButton title="Just 2 minutes" onPress={twoMinutes} />
            {several && <SecondaryButton title="Something else" onPress={choose} />}
          </View>
        </>
      ) : (
        <Text style={styles.suggestion}>Nothing on Today yet. Add one small thing first 🐾</Text>
      )}
    </Sheet>
  );

  return { open, sheet };
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontFamily: font[800], fontSize: 20, color: colors.text },
  pick: { gap: 8 },
  suggestion: { fontFamily: font[600], fontSize: 17, lineHeight: 24, color: colors.text },
  bold: { fontFamily: font[800] },
  soft: { fontFamily: font[600], fontSize: 14, color: colors.textSoft },
  buttons: { gap: 10 },
});
