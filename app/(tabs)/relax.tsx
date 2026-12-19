// Relax: a guided breathing bubble, gentle yoga, and "How do you feel now?".
import { router } from 'expo-router';
import { Play } from 'lucide-react-native';
import { memo, useEffect, useId, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { TAB_SCROLL_BOTTOM } from '@/components/MiniPlayer';
import { Chip, PrimaryButton, Screen, Sheet } from '@/components/ui';
import { breathAt, LENGTHS, MOODS, PATTERNS, PHASE_LABEL, useRelaxSettings, YOGA, type BreathPhase } from '@/data/relax';
import { dayKey, useStore } from '@/data/store';
import { celebrate, stepTick } from '@/lib/feedback';
import { useAwake } from '@/lib/useAwake';
import { colors, font } from '@/theme';

export default function RelaxScreen() {
  const { minutes, pattern } = useRelaxSettings();
  const p = PATTERNS[pattern];
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <Screen scroll contentStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          Relax 😮‍💨
        </Text>
        <Text style={styles.subtitle}>
          A {minutes} minute pause: in {p.inhale}, hold {p.hold}, out {p.exhale}.
        </Text>
      </View>

      <BreathingCard />
      <Pressable onPress={() => setSettingsOpen(true)} accessibilityRole="button" style={styles.settingsLink} hitSlop={6}>
        <Text style={styles.settingsText}>
          {minutes} min · {p.label} · <Text style={styles.settingsChange}>Change</Text>
        </Text>
      </Pressable>

      <Text style={styles.h2}>Gentle yoga</Text>
      {YOGA.map((y) => (
        <Pressable
          key={y.id}
          onPress={() => router.push({ pathname: '/yoga/[id]', params: { id: y.id } })}
          accessibilityRole="button"
          accessibilityLabel={`${y.name}, ${y.line}. Play`}
          style={({ pressed }) => [styles.yogaRow, pressed && { opacity: 0.9 }]}
        >
          <View style={styles.emojiTile}>
            <Text style={styles.emoji}>{y.emoji}</Text>
          </View>
          <View style={styles.yogaText}>
            <Text style={styles.yogaName}>{y.name}</Text>
            <Text style={styles.yogaLine}>{y.line}</Text>
          </View>
          <View style={styles.playRound}>
            <Play size={18} color={colors.yellow} fill={colors.yellow} strokeWidth={2.2} style={{ marginLeft: 2 }} />
          </View>
        </Pressable>
      ))}

      <MoodPicker />

      <Sheet visible={settingsOpen} onClose={() => setSettingsOpen(false)}>
        <BreathSettings />
      </Sheet>
    </Screen>
  );
}

const SCALE: Record<BreathPhase, number> = { in: 1, hold: 1, out: 0.62 };
const IDLE_SCALE = 0.75;
const BUBBLE = 190;

/** The green ball itself. It never changes, so it is drawn once and only scaled. */
const Ball = memo(function Ball() {
  const id = `ball${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg width={BUBBLE} height={BUBBLE}>
      <Defs>
        <RadialGradient id={id} cx="35%" cy="30%" r="75%" fx="35%" fy="30%">
          <Stop offset="0" stopColor="#A8E8B4" />
          <Stop offset="0.55" stopColor="#4E9F68" />
          <Stop offset="1" stopColor="#1E4A37" />
        </RadialGradient>
      </Defs>
      <Circle cx={BUBBLE / 2} cy={BUBBLE / 2} r={BUBBLE / 2} fill={`url(#${id})`} />
    </Svg>
  );
});

function BreathingCard() {
  const { minutes, pattern } = useRelaxSettings();
  const addRelaxWin = useStore((s) => s.addRelaxWin);
  const reduceMotion = useReducedMotion();
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [finished, setFinished] = useState(false);

  const running = startedAt != null;
  useAwake(running);
  const total = minutes * 60_000;
  const elapsed = running ? Math.max(0, Math.min(now - startedAt, total - 1)) : 0;
  const { phase, secondsLeft } = breathAt(pattern, elapsed);

  // Wake up exactly on each second, so the words, the number and the bubble change together.
  useEffect(() => {
    if (startedAt == null) return;
    let timer: ReturnType<typeof setTimeout>;
    const plan = () => {
      timer = setTimeout(tick, 1000 - ((Date.now() - startedAt) % 1000) + 4);
    };
    const tick = () => {
      const t = Date.now();
      if (t - startedAt < total) {
        setNow(t);
        return plan();
      }
      // Time is up: a win.
      setStartedAt(null);
      setFinished(true);
      celebrate();
      addRelaxWin(minutes);
    };
    plan();
    return () => clearTimeout(timer);
  }, [startedAt, total, minutes, addRelaxWin]);

  // A light buzz on each new phase.
  useEffect(() => {
    if (running) stepTick();
  }, [running, phase]);

  // The bubble glides to its new size over the whole phase.
  const p = PATTERNS[pattern];
  const seconds = phase === 'in' ? p.inhale : phase === 'hold' ? p.hold : p.exhale;
  const scale = running && !reduceMotion ? SCALE[phase] : IDLE_SCALE;
  const glide = {
    transitionProperty: 'transform',
    transitionDuration: running ? seconds * 1000 : 400,
    transitionTimingFunction: 'ease-in-out',
  } as const;

  const start = () => {
    const t = Date.now();
    setFinished(false);
    setNow(t);
    setStartedAt(t);
  };

  const leftSeconds = Math.ceil((total - elapsed) / 1000);

  return (
    <View style={styles.breathCard}>
      <View style={styles.bubbleBox}>
        <Animated.View style={[styles.halo, glide, { transform: [{ scale: scale * 1.14 }] }]} />
        <Animated.View style={[styles.bubble, glide, { transform: [{ scale }] }]}>
          <Ball />
        </Animated.View>
        <Text style={styles.phase} accessibilityLiveRegion="polite">
          {running ? PHASE_LABEL[phase] : 'Ready?'}
        </Text>
        <Text style={styles.count}>{running ? secondsLeft : '🌿'}</Text>
      </View>
      {running && (
        <Text style={styles.timeLeft}>
          {Math.floor(leftSeconds / 60)}:{String(leftSeconds % 60).padStart(2, '0')} left
        </Text>
      )}
      {finished && <Text style={styles.done}>Nice, you took a pause 💚</Text>}
      <PrimaryButton title={running ? 'Stop' : 'Start breathing'} onPress={running ? () => setStartedAt(null) : start} style={styles.fullWidth} />
    </View>
  );
}

function BreathSettings() {
  const { minutes, pattern, set } = useRelaxSettings();
  return (
    <View style={styles.sheetBody}>
      <Text style={styles.sheetTitle}>Breathing</Text>
      <Text style={styles.label}>How long?</Text>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {LENGTHS.map((m) => (
          <Chip key={m} label={`${m} min`} selected={minutes === m} onPress={() => set({ minutes: m })} style={styles.chip} />
        ))}
      </View>
      <Text style={styles.label}>Pattern</Text>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {(Object.keys(PATTERNS) as (keyof typeof PATTERNS)[]).map((k) => (
          <Chip key={k} label={PATTERNS[k].label} selected={pattern === k} onPress={() => set({ pattern: k })} style={styles.chip} />
        ))}
      </View>
    </View>
  );
}

function MoodPicker() {
  const addMood = useStore((s) => s.addMood);
  // Today's latest mood is shown as chosen. Every choice is saved with its time; none is "wrong".
  const current = useStore((s) => {
    const last = s.moods[s.moods.length - 1];
    return last && dayKey(last.createdAt) === dayKey() ? last.mood : null;
  });
  return (
    <View style={styles.moodBox}>
      <Text style={styles.label}>How do you feel now?</Text>
      <View style={styles.moods} accessibilityRole="radiogroup">
        {MOODS.map((m) => {
          const selected = current === m.kind;
          return (
            <Pressable
              key={m.kind}
              onPress={() => !selected && addMood(m.kind)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={m.label}
              style={({ pressed }) => [styles.mood, selected && styles.moodSelected, pressed && { opacity: 0.85 }]}
            >
              <Text style={styles.moodEmoji}>{m.emoji}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.moods}>
        {MOODS.map((m) => (
          <Text key={m.kind} style={styles.moodLabel}>
            {m.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14, paddingBottom: TAB_SCROLL_BOTTOM },
  header: { gap: 4 },
  title: { fontFamily: font[800], fontSize: 26, color: colors.text },
  subtitle: { fontFamily: font[400], fontSize: 14, color: colors.textSoft },
  breathCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: 24,
    padding: 16,
    alignItems: 'center',
    gap: 12,
  },
  bubbleBox: { width: 220, height: 220, alignItems: 'center', justifyContent: 'center' },
  bubble: { position: 'absolute', left: 15, top: 15, width: BUBBLE, height: BUBBLE },
  // A soft ring of light. Cheaper to move than a blurred shadow.
  halo: {
    position: 'absolute',
    left: 15,
    top: 15,
    width: BUBBLE,
    height: BUBBLE,
    borderRadius: BUBBLE / 2,
    backgroundColor: 'rgba(123,211,137,0.16)',
  },
  timeLeft: { fontFamily: font[700], fontSize: 14, color: colors.textSoft, fontVariant: ['tabular-nums'] },
  phase: { fontFamily: font[800], fontSize: 17, color: '#0F2A1F' },
  count: { fontFamily: font[800], fontSize: 28, color: '#0F2A1F', fontVariant: ['tabular-nums'] },
  done: { fontFamily: font[800], fontSize: 16, color: colors.green, textAlign: 'center' },
  fullWidth: { alignSelf: 'stretch' },
  settingsLink: { alignSelf: 'center', minHeight: 32, justifyContent: 'center', marginTop: -4 },
  settingsText: { fontFamily: font[700], fontSize: 13, color: colors.textMuted },
  settingsChange: { color: colors.textSoft, textDecorationLine: 'underline' },
  h2: { fontFamily: font[800], fontSize: 16, color: colors.text, marginTop: 4 },
  yogaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  emojiTile: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#1E4A37', alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 24 },
  yogaText: { flex: 1, gap: 2 },
  yogaName: { fontFamily: font[800], fontSize: 15, color: colors.text },
  yogaLine: { fontFamily: font[600], fontSize: 13, color: colors.textMuted },
  playRound: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  moodBox: { gap: 8, marginTop: 4 },
  label: { fontFamily: font[700], fontSize: 14, color: colors.textMuted },
  moods: { flexDirection: 'row', gap: 8 },
  mood: { flex: 1, height: 48, borderRadius: 14, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  moodSelected: { borderColor: colors.yellow, backgroundColor: 'rgba(245,200,76,0.18)' },
  moodEmoji: { fontSize: 24 },
  moodLabel: { flex: 1, textAlign: 'center', fontFamily: font[700], fontSize: 12, color: colors.textSoft },
  sheetBody: { gap: 10 },
  sheetTitle: { fontFamily: font[800], fontSize: 18, color: colors.text, textAlign: 'center' },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, paddingHorizontal: 4 },
});
