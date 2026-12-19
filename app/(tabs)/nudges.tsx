// Mochi's nudges: soft reminders, never bossy, always with "Later". Opens from the side menu and
// the bell on Today. Lives with the tabs (hidden from the tab bar) so the mini player stays visible.
import { router, useFocusEffect } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useShallow } from 'zustand/react/shallow';

import { TAB_SCROLL_BOTTOM } from '@/components/MiniPlayer';
import { MochiAvatar } from '@/components/MochiAvatar';
import { FrequencyPicker, QuietHours } from '@/components/NudgeControls';
import { Card, PrimaryButton, Screen, SecondaryButton } from '@/components/ui';
import { askPermission } from '@/data/notify';
import { hasWins, NUDGE_ORDER, NUDGES, nudgeMessage, runNudgeAction, useNudges, type NudgeKind, type PlannedNudge } from '@/data/nudges';
import { dayKey, useStore } from '@/data/store';
import { colors, font } from '@/theme';

const clock = (at: number) => {
  const d = new Date(at);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** A minute clock, so snoozes end and new nudges show up while the screen is open. */
function useMinute() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export default function NudgesScreen() {
  const now = useMinute();
  const frequency = useStore((s) => s.nudges.frequency);
  const wins = useStore(useShallow((s) => ({ days: s.goodDays.length, tasks: s.tasks.filter((t) => t.doneAt).length })));
  const { planned, snoozedUntil, doneOn, permission, explainerDismissed } = useNudges();

  // Opening this screen clears the orange dot (also when leaving, for nudges that came meanwhile).
  useFocusEffect(
    useCallback(() => {
      useNudges.getState().markSeen();
      return () => useNudges.getState().markSeen();
    }, []),
  );

  const today = dayKey();
  const kinds = NUDGE_ORDER.filter((k) => (k !== 'wins' || hasWins(wins)) && doneOn[k] !== today);
  // The yoga nudge only shows on a day it was planned (after 60+ focus minutes).
  if (planned.some((n) => n.kind === 'yoga' && dayKey(new Date(n.at)) === today)) kinds.unshift('yoga');
  const showExplainer = frequency !== 'off' && permission === 'unknown' && !explainerDismissed;

  const back = () => (router.canGoBack() ? router.back() : router.navigate('/'));

  return (
    <Screen scroll contentStyle={styles.content}>
      <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="Back" style={styles.back} hitSlop={4}>
        <ChevronLeft size={26} color={colors.text} strokeWidth={2.2} />
      </Pressable>

      <View style={styles.header}>
        <BobbingMochi />
        <View style={styles.headerText}>
          <Text style={styles.title} accessibilityRole="header">
            Mochi&apos;s nudges
          </Text>
          <Text style={styles.subtitle}>Soft reminders, never bossy. Snooze anytime 🐾</Text>
        </View>
      </View>

      {showExplainer && <PhoneExplainer />}
      {frequency !== 'off' && permission === 'denied' && (
        <Text style={styles.note}>Phone nudges are off in your phone&apos;s settings. Mochi will still leave them here 🐾</Text>
      )}

      {kinds.map((kind) => (
        <NudgeCard
          key={kind}
          kind={kind}
          message={nudgeMessage(kind, wins)}
          time={timeLabel(kind, planned, now)}
          snoozed={(snoozedUntil[kind] ?? 0) > now}
        />
      ))}

      <Card style={styles.settings}>
        <FrequencyPicker />
      </Card>
      <Card style={styles.settings}>
        <Text style={styles.cardTitle}>Quiet hours 🌙</Text>
        <QuietHours />
      </Card>
    </Screen>
  );
}

/** Today's time for this nudge: when it came, or when it will come. */
function timeLabel(kind: NudgeKind, planned: PlannedNudge[], now: number) {
  const today = dayKey();
  const mine = planned.filter((n) => n.kind === kind && dayKey(new Date(n.at)) === today);
  const given = mine.filter((n) => n.at <= now).pop();
  const next = mine.find((n) => n.at > now);
  if (given) return clock(given.at);
  if (next) return `at ${clock(next.at)}`;
  return 'Anytime';
}

function NudgeCard({ kind, message, time, snoozed }: { kind: NudgeKind; message: string; time: string; snoozed: boolean }) {
  const n = NUDGES[kind];
  return (
    <View style={[styles.card, snoozed && styles.cardSnoozed]}>
      <View style={styles.cardTop}>
        <Text style={styles.emoji}>{n.emoji}</Text>
        <View style={styles.cardText}>
          <View style={styles.titleRow}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {n.title}
            </Text>
            <Text style={styles.time}>{time}</Text>
          </View>
          <Text style={styles.message}>{message}</Text>
        </View>
      </View>
      {snoozed ? (
        <Text style={styles.snoozedText}>No problem, I&apos;ll ask again in 30 min 😺</Text>
      ) : (
        <View style={styles.buttons}>
          <Pressable
            onPress={() => runNudgeAction(kind)}
            accessibilityRole="button"
            hitSlop={4}
            style={({ pressed }) => [styles.actionPill, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.actionText}>{n.action}</Text>
          </Pressable>
          <Pressable
            onPress={() => useNudges.getState().later(kind)}
            accessibilityRole="button"
            accessibilityLabel="Later. Ask again in 30 minutes"
            hitSlop={4}
            style={({ pressed }) => [styles.laterPill, pressed && styles.pressed]}
          >
            <Text style={styles.laterText}>Later 💤</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

/** Shown before asking the phone for permission, never at app start. */
function PhoneExplainer() {
  const [asking, setAsking] = useState(false);
  const allow = async () => {
    setAsking(true);
    useNudges.getState().setPermission(await askPermission());
    setAsking(false);
  };
  return (
    <Card style={styles.explainer}>
      <Text style={styles.cardTitle}>Can Mochi nudge you on your phone? 🔔</Text>
      <Text style={styles.message}>
        A few kind reminders a day, never in your quiet hours. No sounds, no badges. You can change this anytime.
      </Text>
      <View style={styles.explainerButtons}>
        <PrimaryButton title="Yes, nudge me" onPress={allow} disabled={asking} style={styles.flex} />
        <SecondaryButton title="Not now" onPress={() => useNudges.getState().dismissExplainer()} style={styles.flex} />
      </View>
    </Card>
  );
}

function BobbingMochi() {
  const reduceMotion = useReducedMotion();
  const y = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) {
      y.set(0);
      return;
    }
    y.set(withRepeat(withTiming(-8, { duration: 1300, easing: Easing.inOut(Easing.sin) }), -1, true)); // 2.6 s up and down
  }, [reduceMotion, y]);
  const bob = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  return (
    <Animated.View style={[styles.mochiGlow, bob]}>
      <MochiAvatar size={70} circle={84} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14, paddingBottom: TAB_SCROLL_BOTTOM },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -10, marginBottom: -6 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  mochiGlow: { borderRadius: 42, boxShadow: '0px 0px 24px rgba(242,166,90,0.55)' },
  headerText: { flex: 1, gap: 4 },
  title: { fontFamily: font[800], fontSize: 24, color: colors.text },
  subtitle: { fontFamily: font[400], fontSize: 14, color: colors.textSoft },
  note: { fontFamily: font[600], fontSize: 14, lineHeight: 20, color: colors.textSoft },
  card: {
    backgroundColor: 'rgba(23,58,43,0.9)',
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(242,166,90,0.45)',
  },
  cardSnoozed: { borderColor: colors.line },
  cardTop: { flexDirection: 'row', gap: 10 },
  emoji: { fontSize: 24, width: 24, textAlign: 'center' },
  cardText: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { flexShrink: 1, fontFamily: font[800], fontSize: 15, color: colors.text },
  time: { marginLeft: 'auto', fontFamily: font[700], fontSize: 12, color: colors.textMuted },
  message: { fontFamily: font[400], fontSize: 14, lineHeight: 19, color: colors.textSoft },
  buttons: { flexDirection: 'row', gap: 8, marginLeft: 34 },
  actionPill: { height: 36, paddingHorizontal: 14, borderRadius: 999, backgroundColor: colors.yellow, justifyContent: 'center' },
  actionText: { fontFamily: font[800], fontSize: 13, color: colors.bg },
  laterPill: { height: 36, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: colors.line, justifyContent: 'center' },
  laterText: { fontFamily: font[800], fontSize: 13, color: colors.textSoft },
  pressed: { backgroundColor: 'rgba(123,211,137,0.1)' },
  snoozedText: { marginLeft: 34, fontFamily: font[800], fontSize: 13, color: colors.green },
  settings: { gap: 10 },
  explainer: { gap: 10, borderColor: 'rgba(242,166,90,0.45)' },
  explainerButtons: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
});
