// Welcome guide: 7 cards on first launch (and again from Me). Swipe or use Back / Next.
import { router } from 'expo-router';
import { useEffect, useId, useState } from 'react';
import { PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { MochiAvatar } from '@/components/MochiAvatar';
import { MovingBackground } from '@/components/MovingBackground';
import { PrimaryButton, SecondaryButton } from '@/components/ui';
import { selectName, useStore } from '@/data/store';
import { colors, font } from '@/theme';

type GuideCard = { emoji: string | null; title: string; what: string; why: string };

function cards(name: string): GuideCard[] {
  return [
    {
      emoji: null,
      title: `Hi ${name || 'friend'}, I'm Mochi 🐾`,
      what: 'This app is made for brains that think fast and jump around. No pressure here, ever.',
      why: 'Most todo apps were built for brains that stay still. This one helps you start, and celebrates every small win.',
    },
    {
      emoji: '✅',
      title: 'Today: 5 tasks max',
      what: 'Only 5 tasks a day, each split into tiny steps with its own little bar.',
      why: 'A long list can freeze an ADHD brain. A short list and small steps make starting feel possible, and each step gives a little reward.',
    },
    {
      emoji: '💭',
      title: 'Brain dump',
      what: 'Write everything on your mind, messy is fine. Turn it into tasks only if you want.',
      why: 'ADHD makes it hard to hold many thoughts at once. Writing them down frees your head, so you stop worrying about forgetting.',
    },
    {
      emoji: '⏱️',
      title: 'Focus and "Just 2 minutes"',
      what: 'A visible timer with a plant that grows. Not ready for 25 minutes? Try just 2.',
      why: 'Starting is the hardest part. A tiny start beats waiting for motivation, and a visible timer helps with time blindness.',
    },
    {
      emoji: '😮‍💨',
      title: 'Relax when it is too much',
      what: 'Slow breathing, gentle yoga with Mochi, and calm piano and lofi music.',
      why: 'Big feelings and overwhelm come fast with ADHD. A short pause calms your body, so your brain can focus again.',
    },
    {
      emoji: '🏆',
      title: 'Wins only',
      what: 'Your score only goes up. The Done list shows what you did, never what you missed.',
      why: 'Guilt and red warnings make ADHD brains avoid the app. Seeing your wins builds motivation and self-esteem.',
    },
    {
      emoji: '🔔',
      title: 'Gentle nudges',
      what: 'A few soft reminders, with a Later button, are coming soon. You will choose how often.',
      why: 'Too many alerts become noise and stress. A few kind nudges help you remember without feeling bossed around.',
    },
  ];
}

const CARD_COUNT = 7;

function finish() {
  useStore.getState().setGuideSeen();
  if (router.canGoBack()) router.dismissTo('/');
  else router.replace('/');
}

export default function WelcomeGuide() {
  const insets = useSafeAreaInsets();
  const name = useStore(selectName);
  const list = cards(name);
  const [index, setIndex] = useState(0);
  const card = list[index];
  const last = index === list.length - 1;

  const go = (to: number) => setIndex(Math.max(0, Math.min(list.length - 1, to)));

  // Swipe left for next, right for back.
  const [swipe] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderRelease: (_, g) => {
        if (g.dx < -50) setIndex((i) => Math.min(CARD_COUNT - 1, i + 1));
        else if (g.dx > 50) setIndex((i) => Math.max(0, i - 1));
      },
    }),
  );

  // The circle pops in on each new card.
  const reduceMotion = useReducedMotion();
  const pop = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion) return;
    pop.set(0.85);
    pop.set(withTiming(1, { duration: 450 }));
  }, [index, pop, reduceMotion]);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  return (
    <View style={styles.screen} {...swipe.panHandlers}>
      <MovingBackground />
      <View style={[styles.inner, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 36 }]}>
        <View style={styles.topRow}>
          <Text style={styles.count}>
            {index + 1} of {list.length}
          </Text>
          <Pressable onPress={finish} accessibilityRole="button" hitSlop={10} style={styles.skip}>
            <Text style={styles.skipText}>Skip</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          <Animated.View style={[styles.circleWrap, popStyle]}>
            {card.emoji ? <EmojiCircle emoji={card.emoji} /> : <MochiAvatar size={140} circle={170} style={styles.mochiGlow} />}
          </Animated.View>
          <Text style={styles.title} accessibilityRole="header">
            {card.title}
          </Text>
          <Text style={styles.what}>{card.what}</Text>
          <View style={styles.why}>
            <MochiAvatar size={36} />
            <View style={styles.whyText}>
              <Text style={styles.whyLabel}>{index === 0 ? 'Why it is different' : 'Why it helps ADHD'}</Text>
              <Text style={styles.whyBody}>{card.why}</Text>
            </View>
          </View>
        </ScrollView>

        <View style={styles.dots} accessibilityLabel={`Card ${index + 1} of ${list.length}`}>
          {list.map((_, i) => (
            <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>
        <View style={styles.buttons}>
          {index > 0 && <SecondaryButton title="Back" onPress={() => go(index - 1)} style={styles.back} />}
          <PrimaryButton
            title={index === 0 ? 'Show me around' : last ? "Let's start 🌱" : 'Next'}
            onPress={() => (last ? finish() : go(index + 1))}
            style={styles.next}
          />
        </View>
      </View>
    </View>
  );
}

function EmojiCircle({ emoji }: { emoji: string }) {
  const id = `guide${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View style={styles.emojiCircle}>
      <Svg width={170} height={170} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#2F6B50" />
            <Stop offset="1" stopColor="#173A2B" />
          </RadialGradient>
        </Defs>
        <Circle cx={85} cy={85} r={84.5} fill={`url(#${id})`} stroke="rgba(123,211,137,0.45)" strokeWidth={1} />
      </Svg>
      <Text style={styles.bigEmoji}>{emoji}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // No text selection, so a mouse drag on web swipes instead of highlighting text.
  screen: { flex: 1, backgroundColor: colors.bg, userSelect: 'none' },
  inner: { flex: 1, paddingHorizontal: 24 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  count: { fontFamily: font[800], fontSize: 14, color: colors.textMuted },
  skip: { minHeight: 44, minWidth: 44, alignItems: 'flex-end', justifyContent: 'center' },
  skipText: { fontFamily: font[700], fontSize: 15, color: colors.textSoft },
  body: { alignItems: 'center', gap: 14, paddingTop: 20, paddingBottom: 20 },
  circleWrap: { width: 170, height: 170, marginBottom: 8 },
  mochiGlow: { boxShadow: '0px 0px 60px rgba(242,166,90,0.45)' },
  emojiCircle: {
    width: 170,
    height: 170,
    borderRadius: 85,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 0px 40px rgba(123,211,137,0.25)',
  },
  bigEmoji: { fontSize: 76 },
  title: { fontFamily: font[800], fontSize: 28, color: colors.text, textAlign: 'center' },
  what: { fontFamily: font[400], fontSize: 16, lineHeight: 23, color: colors.textSoft, textAlign: 'center' },
  why: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    alignSelf: 'stretch',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginTop: 4,
  },
  whyText: { flex: 1, gap: 4 },
  whyLabel: { fontFamily: font[800], fontSize: 13, color: colors.green },
  whyBody: { fontFamily: font[400], fontSize: 15, lineHeight: 22, color: colors.text },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginVertical: 16 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.line },
  dotActive: { width: 24, backgroundColor: colors.yellow },
  buttons: { flexDirection: 'row', gap: 10 },
  back: { flex: 1 },
  next: { flex: 2 },
});
