// Focus: what you're working on, a visible timer with a growing plant, sound chips (they control
// the mini player), and your own list of distracting apps. Opens in 2-minute mode from "⏱ 2 min".
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TAB_SCROLL_BOTTOM } from '@/components/MiniPlayer';
import { DistractingApps } from '@/components/DistractingApps';
import { FocusTimer } from '@/components/FocusTimer';
import { PomoCount } from '@/components/StartPomo';
import { LeaveReminder } from '@/components/LeaveReminder';
import { Chip, PrimaryButton, Screen, SecondaryButton, Sheet } from '@/components/ui';
import { workLabel } from '@/data/calendar';
import { listApps, useDistractions } from '@/data/distractions';
import { usePlayer } from '@/data/player';
import { KIND_LABEL, KINDS, trackById, type TrackKind } from '@/data/tracks';
import { BREAKS, focusDuration, formatClock, MIN, plantGrowth, timeLeft, useClock, useFocus, type BreakMinutes, type FocusKind } from '@/data/focus';
import { selectOpenToday, useStore } from '@/data/store';
import { canFloat, openFloatingTimer } from '@/lib/floatingTimer';
import { colors, font, radius } from '@/theme';

const SOUNDS: (TrackKind | 'off')[] = [...KINDS, 'off'];

const FOCUS_KINDS: FocusKind[] = [25, 2];
/** What the Start button will start. */
type Pick = { type: 'focus'; min: FocusKind } | { type: 'break'; min: BreakMinutes };

/** At the start of a round, Mochi says your distracting apps can wait. */
const REMINDER_MS = 8000;

export default function FocusScreen() {
  const params = useLocalSearchParams<{ taskId?: string; mode?: string }>();
  const f = useFocus();
  const task = useStore((s) => s.tasks.find((t) => t.id === f.taskId && !t.doneAt));
  const work = useStore((s) => workLabel(s, f.taskId, f.itemId));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pick, setPick] = useState<Pick>({ type: 'focus', min: 25 });
  // The chips show and control the mini player: Off pauses it.
  const sound = usePlayer((s) => (s.playing ? trackById(s.trackId).kind : 'off'));
  const soundError = usePlayer((s) => s.error);
  const pickSound = (s: TrackKind | 'off') => (s === 'off' ? usePlayer.getState().pause() : usePlayer.getState().playKind(s));
  const apps = useDistractions((s) => s.apps);

  // After a break, the next thing is a focus round again.
  const endBreak = () => {
    setPick({ type: 'focus', min: 25 });
    f.backToIdle();
  };

  // A kind word for 3 seconds after stopping early.
  const [stopNote, setStopNote] = useState<string | null>(null);
  useEffect(() => {
    if (!stopNote) return;
    const timer = setTimeout(() => setStopNote(null), 3000);
    return () => clearTimeout(timer);
  }, [stopNote]);
  const stop = () => {
    const minutes = f.stopEarly();
    setStopNote(minutes > 0 ? `Nice, you focused ${minutes} ${minutes === 1 ? 'minute' : 'minutes'} 🌱 +${minutes}` : 'Nice, you started 🌱 That counts.');
  };

  // "⏱ 2 min" from Today / Welcome back: pick that task and start a 2-minute round.
  useEffect(() => {
    if (params.mode !== '2') return;
    const s = useFocus.getState();
    if (s.mode === 'running' || s.mode === 'paused') s.stopEarly();
    s.pickTask(params.taskId ?? null);
    s.start(2);
    router.setParams({ mode: undefined, taskId: undefined });
  }, [params.mode, params.taskId]);

  const now = useClock((c) => c.now);
  const duration = f.mode === 'idle' ? pick.min * MIN : f.mode === 'break' ? f.breakMin * MIN : focusDuration(f.kind);
  const remaining = f.mode === 'idle' ? duration : timeLeft(f, now);

  // When the clock reaches zero, focusSounds.ts finishes the round (it works on every tab).
  const active = f.mode === 'running' || f.mode === 'paused';
  const doneFraction = active ? (duration - remaining) / duration : 0;
  const growth = active ? plantGrowth(doneFraction) : f.mode === 'idle' ? f.growth : 1;

  if (f.mode === 'break') {
    const breakOver = remaining === 0;
    return (
      <Screen scroll contentStyle={styles.content}>
        <Text style={styles.title}>Focus</Text>
        <View style={styles.breakCard}>
          <FocusTimer
            progress={(duration - remaining) / duration}
            growth={f.growth}
            time={formatClock(remaining)}
            timeLabel={`${Math.ceil(remaining / MIN)} minutes of break left`}
          />
          <Text style={styles.breakTitle}>{breakOver ? 'Break is over 🍵' : `Take ${f.breakMin}. You earned it 🍵`}</Text>
          <Text style={styles.breakText}>
            {breakOver ? 'Ready when you are. No rush.' : 'Stretch, sip some water, look out of the window.'}
          </Text>
        </View>
        <PrimaryButton title={breakOver ? 'Back to focus' : 'End break'} onPress={endBreak} />
      </Screen>
    );
  }

  if (f.mode === 'started') {
    return (
      <Screen scroll contentStyle={styles.content}>
        <Text style={styles.title}>Focus</Text>
        <FocusTimer progress={1} growth={1} time="00:00" timeLabel="2 minutes done" />
        <Text style={styles.startedTitle}>Nice, you started! 🌱</Text>
        <Text style={styles.line}>Starting was the hardest part, and you did it.</Text>
        <View style={styles.buttons}>
          <PrimaryButton title="Keep going" onPress={f.keepGoing} style={styles.mainButton} accessibilityLabel="Keep going for 25 minutes" />
          <SecondaryButton title="Stop here" onPress={f.backToIdle} style={styles.sideButton} />
        </View>
      </Screen>
    );
  }

  const minutesLeft = Math.ceil(remaining / 60_000);
  const line =
    f.mode === 'running'
      ? apps.length > 0 && duration - remaining < REMINDER_MS
        ? `${listApps(apps)} can wait 🌱`
        : f.kind === 2
          ? 'Just start. You can stop after 2 minutes.'
          : 'Your plant is growing. Stay with it.'
      : f.mode === 'idle' && pick.type === 'break'
        ? 'Rest is part of the work. A soft bell tells you when it ends.'
        : 'Stopping early is okay. Your plant keeps what it grew.';

  return (
    <Screen scroll contentStyle={styles.content}>
      <Text style={styles.title} accessibilityRole="header">
        Focus
      </Text>

      <Pressable
        onPress={() => !active && setPickerOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Working on ${work ?? 'anything'}. Change`}
        style={styles.workingOn}
      >
        <View style={styles.workingText}>
          <Text style={styles.workingLabel}>Working on</Text>
          <Text style={styles.workingTitle} numberOfLines={1}>
            {work ?? '✨ Just focusing'}
          </Text>
        </View>
        {task && <PomoCount taskId={task.id} />}
        {!active && <Text style={styles.change}>Change</Text>}
      </Pressable>

      {!active && (
        <View style={styles.group} accessibilityRole="radiogroup">
          <View style={styles.pickLine}>
            <Text style={[styles.label, styles.pickLabel]}>Focus</Text>
            {FOCUS_KINDS.map((min) => (
              <Chip key={min} label={`${min} min`} selected={pick.type === 'focus' && pick.min === min} onPress={() => setPick({ type: 'focus', min })} style={styles.pickChip} />
            ))}
          </View>
          <View style={styles.pickLine}>
            <Text style={[styles.label, styles.pickLabel]}>Break</Text>
            {BREAKS.map((min) => (
              <Chip key={min} label={`${min} min`} selected={pick.type === 'break' && pick.min === min} onPress={() => setPick({ type: 'break', min })} style={styles.pickChip} />
            ))}
          </View>
        </View>
      )}

      <FocusTimer
        progress={doneFraction}
        growth={growth}
        time={formatClock(remaining)}
        timeLabel={`${minutesLeft} ${minutesLeft === 1 ? 'minute' : 'minutes'} left`}
      />
      <Text style={styles.line} accessibilityLiveRegion="polite">
        {active ? line : (stopNote ?? line)}
      </Text>

      <View style={styles.buttons}>
        <PrimaryButton
          title={f.mode === 'running' ? 'Pause' : f.mode === 'paused' ? 'Keep going' : pick.type === 'break' ? `Start ${pick.min} min break` : `Start ${pick.min} min`}
          onPress={f.mode === 'running' ? f.pause : f.mode === 'paused' ? f.resume : () => (pick.type === 'break' ? f.startBreak(pick.min) : f.start(pick.min))}
          style={styles.mainButton}
        />
        {active && <SecondaryButton title="Stop early" onPress={stop} style={styles.sideButton} />}
      </View>
      {canFloat() && <SecondaryButton title="Keep it on top of other apps" onPress={() => void openFloatingTimer()} />}

      <View style={styles.group}>
        <Text style={styles.label}>Sound</Text>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {SOUNDS.map((s) => (
            <Chip key={s} label={s === 'off' ? 'Off' : KIND_LABEL[s]} selected={sound === s} onPress={() => pickSound(s)} style={styles.chip} />
          ))}
        </View>
        {soundError != null && <Text style={styles.soundError}>The phone didn&apos;t play the sound. It said: {soundError}</Text>}
      </View>

      <DistractingApps />
      <LeaveReminder />

      <Sheet visible={pickerOpen} onClose={() => setPickerOpen(false)}>
        <TaskPicker
          onPick={(id) => {
            f.pickTask(id);
            setPickerOpen(false);
          }}
          selected={f.taskId}
        />
      </Sheet>
    </Screen>
  );
}

function TaskPicker({ onPick, selected }: { onPick: (id: string | null) => void; selected: string | null }) {
  const today = useStore((s) => selectOpenToday(s));
  const someday = useStore((s) => s.tasks.filter((t) => t.list === 'someday' && !t.doneAt));
  const row = (id: string | null, label: string) => (
    <Pressable
      key={id ?? 'none'}
      onPress={() => onPick(id)}
      accessibilityRole="radio"
      accessibilityState={{ selected: selected === id }}
      style={({ pressed }) => [styles.pickRow, selected === id && styles.pickSelected, pressed && { opacity: 0.85 }]}
    >
      <Text style={styles.pickText} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
  return (
    <>
      <Text style={styles.pickTitle}>What will you work on?</Text>
      {today.map((t) => row(t.id, `${t.emoji} ${t.title}`))}
      {someday.length > 0 && <Text style={styles.label}>Someday</Text>}
      {someday.map((t) => row(t.id, `${t.emoji} ${t.title}`))}
      {row(null, '✨ Just focusing')}
    </>
  );
}

const styles = StyleSheet.create({
  content: { gap: 18, paddingBottom: TAB_SCROLL_BOTTOM },
  title: { fontFamily: font[800], fontSize: 26, color: colors.text },
  workingOn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 14,
    minHeight: 44,
  },
  workingText: { flex: 1, gap: 2 },
  workingLabel: { fontFamily: font[600], fontSize: 13, color: colors.textMuted },
  workingTitle: { fontFamily: font[800], fontSize: 15, color: colors.text },
  change: { fontFamily: font[800], fontSize: 13, color: colors.yellow },
  line: { fontFamily: font[400], fontSize: 14, color: colors.textSoft, textAlign: 'center', marginTop: -6 },
  buttons: { flexDirection: 'row', gap: 10 },
  mainButton: { flex: 2 },
  sideButton: { flex: 1, paddingHorizontal: 8 },
  group: { gap: 10 },
  label: { fontFamily: font[700], fontSize: 14, color: colors.textMuted },
  soundError: { fontFamily: font[600], fontSize: 13, lineHeight: 18, color: colors.textSoft },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexGrow: 1, flexBasis: '22%', paddingHorizontal: 4 },
  breakCard: {
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.bigCard,
    padding: 24,
    marginTop: 20,
  },
  breakTitle: { fontFamily: font[800], fontSize: 22, color: colors.text, textAlign: 'center' },
  breakText: { fontFamily: font[400], fontSize: 16, color: colors.textSoft, textAlign: 'center' },
  pickLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pickLabel: { width: 52 },
  pickChip: { flex: 1, paddingHorizontal: 4 },
  startedTitle: { fontFamily: font[800], fontSize: 24, color: colors.text, textAlign: 'center' },
  pickTitle: { fontFamily: font[800], fontSize: 18, color: colors.text, textAlign: 'center' },
  pickRow: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: colors.bgDeep,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  pickSelected: { borderColor: colors.yellow },
  pickText: { fontFamily: font[700], fontSize: 15, color: colors.text },
});

