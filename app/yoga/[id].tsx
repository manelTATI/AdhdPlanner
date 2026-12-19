// A guided yoga routine: one step at a time, with a ring timer, Next and Pause.
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, Easing, FadeIn, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { MochiAvatar } from '@/components/MochiAvatar';
import { MovingBackground } from '@/components/MovingBackground';
import { StretchGuide } from '@/components/StretchGuide';
import { PrimaryButton, SecondaryButton } from '@/components/ui';
import { yogaById } from '@/data/relax';
import { celebrate, stepTick } from '@/lib/feedback';
import { useAwake } from '@/lib/useAwake';
import { colors, font } from '@/theme';

const RING = 248;
const STROKE = 8;
const R = (RING - STROKE) / 2;
const CIRC = 2 * Math.PI * R;
const ArcCircle = Animated.createAnimatedComponent(Circle);

export default function YogaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const yoga = yogaById(id);
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [seconds, setSeconds] = useState(yoga?.steps[0].seconds ?? 0);
  const done = !!yoga && index >= yoga.steps.length;
  const arc = useSharedValue(0); // 0..1 of this step
  const endsAt = useRef(0);
  const pausedWith = useRef<number | null>(null); // ms still to go when paused
  useAwake(!!yoga && !paused && !done);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/relax'));

  const goTo = (n: number) => {
    if (!yoga) return;
    if (n >= yoga.steps.length) celebrate();
    else {
      stepTick();
      setSeconds(yoga.steps[n].seconds);
    }
    pausedWith.current = null;
    setIndex(n);
    setPaused(false);
  };

  const togglePause = () => {
    if (!paused) pausedWith.current = Math.max(0, endsAt.current - Date.now());
    setPaused(!paused);
  };

  // Count down by the real clock. The ring glides by itself; we only wake up once a second for the number.
  // When a step's time is up, move on by itself.
  useEffect(() => {
    if (!yoga || paused || done) return;
    const total = yoga.steps[index].seconds * 1000;
    const ms = pausedWith.current ?? total;
    pausedWith.current = null;
    const end = Date.now() + ms;
    endsAt.current = end;
    arc.set(1 - ms / total);
    arc.set(withTiming(1, { duration: ms, easing: Easing.linear }));

    let timer: ReturnType<typeof setTimeout>;
    const plan = () => {
      timer = setTimeout(tick, (Math.max(1, end - Date.now()) % 1000 || 1000) + 4);
    };
    const tick = () => {
      const left = end - Date.now();
      if (left <= 0) return goTo(index + 1);
      setSeconds(Math.ceil(left / 1000));
      plan();
    };
    plan();
    return () => {
      clearTimeout(timer);
      cancelAnimation(arc);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yoga, paused, done, index]);

  const arcProps = useAnimatedProps(() => ({ strokeDashoffset: CIRC * (1 - arc.get()) }));

  if (!yoga) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + 40 }]}>
        <Text style={styles.step}>This stretch was not found.</Text>
        <PrimaryButton title="Back to Relax" onPress={close} />
      </View>
    );
  }

  const step = yoga.steps[Math.min(index, yoga.steps.length - 1)];
  const upNext = yoga.steps[index + 1];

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
            <View style={styles.dots} accessibilityLabel={`Step ${index + 1} of ${yoga.steps.length}`}>
              {yoga.steps.map((_, i) => (
                <View key={i} style={[styles.dot, i < index && styles.dotDone, i === index && styles.dotNow]} />
              ))}
            </View>
            <View style={styles.ring}>
              <Svg width={RING} height={RING} style={StyleSheet.absoluteFill}>
                <Circle cx={RING / 2} cy={RING / 2} r={R} stroke={colors.bgDeep} strokeWidth={STROKE} fill="none" />
                <ArcCircle
                  cx={RING / 2}
                  cy={RING / 2}
                  r={R}
                  stroke={colors.green}
                  strokeWidth={STROKE}
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={`${CIRC} ${CIRC}`}
                  transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
                  animatedProps={arcProps}
                />
              </Svg>
              <StretchGuide move={step.move} paused={paused} />
            </View>
            <Text style={styles.ringTime}>{paused ? 'Paused' : seconds}</Text>
            <Animated.View key={index} entering={FadeIn.duration(350)} style={styles.stepBox}>
              <Text style={styles.step} accessibilityLiveRegion="polite">
                {step.text}
              </Text>
            </Animated.View>
            {upNext && (
              <Text style={styles.upNext} numberOfLines={1}>
                Next: {upNext.text}
              </Text>
            )}
          </View>
        )}

        <Text style={styles.safety}>Stop if anything hurts.</Text>
        {done ? (
          <View style={styles.buttons}>
            <SecondaryButton title="Do it again" onPress={() => goTo(0)} style={styles.flex} />
            <PrimaryButton title="Back to Relax" onPress={close} style={styles.flex} />
          </View>
        ) : (
          <View style={styles.buttons}>
            {index > 0 && (
              <Pressable onPress={() => goTo(index - 1)} accessibilityRole="button" accessibilityLabel="Previous step" style={styles.previous}>
                <ChevronLeft size={24} color={colors.text} strokeWidth={2.4} />
              </Pressable>
            )}
            <SecondaryButton title={paused ? 'Keep going' : 'Pause'} onPress={togglePause} style={styles.flex} />
            <PrimaryButton title={index + 1 >= yoga.steps.length ? 'Finish' : 'Next'} onPress={() => goTo(index + 1)} style={styles.flex} />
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  dots: { flexDirection: 'row', gap: 6, alignSelf: 'stretch' },
  dot: { flex: 1, height: 5, borderRadius: 3, backgroundColor: colors.line },
  dotDone: { backgroundColor: colors.green },
  dotNow: { backgroundColor: colors.yellow },
  stepBox: { minHeight: 60, justifyContent: 'center' },
  upNext: { fontFamily: font[600], fontSize: 13, color: colors.textMuted, maxWidth: 320 },
  previous: { width: 56, height: 56, borderRadius: 18, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  step: { fontFamily: font[800], fontSize: 20, lineHeight: 27, color: colors.text, textAlign: 'center', maxWidth: 340 },
  ring: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
  ringTime: { fontFamily: font[800], fontSize: 28, color: colors.text, fontVariant: ['tabular-nums'] },
  doneTitle: { fontFamily: font[800], fontSize: 24, color: colors.text },
  safety: { fontFamily: font[600], fontSize: 14, color: colors.textSoft, textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
});
