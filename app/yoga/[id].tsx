// A guided yoga routine: one step at a time, with a ring timer, Next and Pause.
import { router, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { MochiAvatar } from '@/components/MochiAvatar';
import { MovingBackground } from '@/components/MovingBackground';
import { PrimaryButton, SecondaryButton } from '@/components/ui';
import { yogaById } from '@/data/relax';
import { celebrate, stepTick } from '@/lib/feedback';
import { colors, font } from '@/theme';

const RING = 132;
const STROKE = 8;
const R = (RING - STROKE) / 2;
const CIRC = 2 * Math.PI * R;

export default function YogaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const yoga = yogaById(id);
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const [left, setLeft] = useState(() => (yoga ? yoga.steps[0].seconds * 1000 : 0));
  const [paused, setPaused] = useState(false);
  const done = !!yoga && index >= yoga.steps.length;
  const leftRef = useRef(left);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/relax'));

  const next = () => {
    if (!yoga) return;
    const n = index + 1;
    if (n >= yoga.steps.length) celebrate();
    else stepTick();
    setIndex(n);
    leftRef.current = n < yoga.steps.length ? yoga.steps[n].seconds * 1000 : 0;
    setLeft(leftRef.current);
    setPaused(false);
  };

  // Count down; when a step's time is up, move on by itself.
  useEffect(() => {
    if (!yoga || paused || done) return;
    const tick = setInterval(() => {
      leftRef.current = Math.max(0, leftRef.current - 250);
      if (leftRef.current === 0) next();
      else setLeft(leftRef.current);
    }, 250);
    return () => clearInterval(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yoga, paused, done, index]);

  if (!yoga) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + 40 }]}>
        <Text style={styles.step}>This stretch was not found.</Text>
        <PrimaryButton title="Back to Relax" onPress={close} />
      </View>
    );
  }

  const step = yoga.steps[Math.min(index, yoga.steps.length - 1)];
  const fraction = done ? 1 : 1 - left / (step.seconds * 1000);

  return (
    <View style={styles.screen}>
      <MovingBackground />
      <View style={[styles.inner, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.top}>
          <Text style={styles.name}>{yoga.name}</Text>
          <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
            <X size={24} color={colors.text} strokeWidth={2.2} />
          </Pressable>
        </View>

        {done ? (
          <View style={styles.center}>
            <MochiAvatar size={96} mood="cheering" />
            <Text style={styles.doneTitle}>Nice stretch 💚</Text>
            <Text style={styles.safety}>Your body says thank you. Purr.</Text>
          </View>
        ) : (
          <View style={styles.center}>
            <Text style={styles.bigEmoji}>{yoga.emoji}</Text>
            <Text style={styles.stepCount}>
              Step {index + 1} of {yoga.steps.length}
            </Text>
            <Text style={styles.step} accessibilityLiveRegion="polite">
              {step.text}
            </Text>
            <View style={styles.ring}>
              <Svg width={RING} height={RING}>
                <Circle cx={RING / 2} cy={RING / 2} r={R} stroke={colors.bgDeep} strokeWidth={STROKE} fill="none" />
                <Circle
                  cx={RING / 2}
                  cy={RING / 2}
                  r={R}
                  stroke={colors.green}
                  strokeWidth={STROKE}
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={`${CIRC} ${CIRC}`}
                  strokeDashoffset={CIRC * (1 - fraction)}
                  transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
                />
              </Svg>
              <Text style={styles.ringTime}>{Math.ceil(left / 1000)}</Text>
            </View>
          </View>
        )}

        <Text style={styles.safety}>Stop if anything hurts.</Text>
        {done ? (
          <PrimaryButton title="Back to Relax" onPress={close} />
        ) : (
          <View style={styles.buttons}>
            <SecondaryButton title={paused ? 'Keep going' : 'Pause'} onPress={() => setPaused((p) => !p)} style={styles.flex} />
            <PrimaryButton title={index + 1 >= yoga.steps.length ? 'Finish' : 'Next'} onPress={next} style={styles.flex} />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  inner: { flex: 1, paddingHorizontal: 20, gap: 14 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  name: { fontFamily: font[800], fontSize: 18, color: colors.text },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  bigEmoji: { fontSize: 72 },
  stepCount: { fontFamily: font[700], fontSize: 14, color: colors.textMuted },
  step: { fontFamily: font[800], fontSize: 22, lineHeight: 30, color: colors.text, textAlign: 'center', maxWidth: 340 },
  ring: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
  ringTime: { position: 'absolute', fontFamily: font[800], fontSize: 28, color: colors.text, fontVariant: ['tabular-nums'] },
  doneTitle: { fontFamily: font[800], fontSize: 24, color: colors.text },
  safety: { fontFamily: font[600], fontSize: 14, color: colors.textSoft, textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
});
