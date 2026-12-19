// Focus: what you're working on, a visible timer with a growing plant, sound chips (they control
// the mini player), and the app-blocking card (coming soon). Opens in 2-minute mode from "⏱ 2 min".
import { router, useLocalSearchParams } from 'expo-router';
import { PhoneOff } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TAB_SCROLL_BOTTOM } from '@/components/MiniPlayer';
import { FocusTimer } from '@/components/FocusTimer';
import { MochiAvatar } from '@/components/MochiAvatar';
import { Chip, PrimaryButton, Screen, SecondaryButton, Sheet } from '@/components/ui';
import { usePlayer } from '@/data/player';
import { trackById, type TrackKind } from '@/data/tracks';
import { focusDuration, formatClock, plantGrowth, useFocus, useNow } from '@/data/focus';
import { selectOpenToday, useStore } from '@/data/store';
import { celebrate } from '@/lib/feedback';
import { colors, font, radius } from '@/theme';

const SOUNDS = ['Rain', 'Lofi', 'Noise', 'Off'] as const;
type Sound = (typeof SOUNDS)[number];
const KIND_OF: Record<Exclude<Sound, 'Off'>, TrackKind> = { Rain: 'rain', Lofi: 'lofi', Noise: 'noise' };
const SOUND_OF: Record<TrackKind, Sound> = { rain: 'Rain', lofi: 'Lofi', noise: 'Noise' };

export default function FocusScreen() {
  const params = useLocalSearchParams<{ taskId?: string; mode?: string }>();
  const f = useFocus();
  const task = useStore((s) => s.tasks.find((t) => t.id === f.taskId && !t.doneAt));
  const [pickerOpen, setPickerOpen] = useState(false);
  // The chips show and control the mini player: Off pauses it.
  const sound: Sound = usePlayer((s) => (s.playing ? SOUND_OF[trackById(s.trackId).kind] : 'Off'));
  const pickSound = (s: Sound) => (s === 'Off' ? usePlayer.getState().pause() : usePlayer.getState().playKind(KIND_OF[s]));
  const [blockNote, setBlockNote] = useState(false);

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

  const ticking = f.mode === 'running' || f.mode === 'break';
  const now = useNow(ticking);
  const duration = focusDuration(f.kind);
  const remaining =
    f.mode === 'running' && f.endsAt != null
      ? Math.max(0, f.endsAt - now)
      : f.mode === 'paused' && f.remainingMs != null
        ? f.remainingMs
        : f.mode === 'break' && f.endsAt != null
          ? Math.max(0, f.endsAt - now)
          : duration;

  // The clock reached zero: count the round as a win.
  const completed = useRef(false);
  useEffect(() => {
    if (f.mode === 'running' && remaining === 0 && !completed.current) {
      completed.current = true;
      celebrate();
      f.complete();
    }
    if (f.mode !== 'running') completed.current = false;
  }, [f, remaining]);

  const active = f.mode === 'running' || f.mode === 'paused';
  const doneFraction = active ? (duration - remaining) / duration : 0;
  const growth = active ? plantGrowth(doneFraction) : f.mode === 'idle' ? f.growth : 1;

  if (f.mode === 'break') {
    const breakOver = remaining === 0;
    return (
      <Screen scroll contentStyle={styles.content}>
        <Text style={styles.title}>Focus</Text>
        <View style={styles.breakCard}>
          <MochiAvatar size={64} />
          <Text style={styles.breakTitle}>{breakOver ? 'Break is over 🌿' : 'Take 5. You earned it 🌿'}</Text>
          <Text style={styles.breakText}>
            {breakOver ? 'Ready when you are. No rush.' : 'Stretch, sip some water, look out of the window.'}
          </Text>
          {!breakOver && <Text style={styles.breakClock}>{formatClock(remaining)}</Text>}
        </View>
        <PrimaryButton title={breakOver ? 'Back to focus' : 'Skip break'} onPress={f.backToIdle} />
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
      ? f.kind === 2
        ? 'Just start. You can stop after 2 minutes.'
        : 'Your plant is growing. Stay with it.'
      : 'Stopping early is okay. Your plant keeps what it grew.';

  return (
    <Screen scroll contentStyle={styles.content}>
      <Text style={styles.title} accessibilityRole="header">
        Focus
      </Text>

      <Pressable
        onPress={() => !active && setPickerOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Working on ${task?.title ?? 'anything'}. Change`}
        style={styles.workingOn}
      >
        <View style={styles.workingText}>
          <Text style={styles.workingLabel}>Working on</Text>
          <Text style={styles.workingTitle} numberOfLines={1}>
            {task ? `${task.emoji} ${task.title}` : '✨ Just focusing'}
          </Text>
        </View>
        {!active && <Text style={styles.change}>Change</Text>}
      </Pressable>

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
          title={f.mode === 'running' ? 'Pause' : f.mode === 'paused' ? 'Keep going' : 'Start 25 min'}
          onPress={f.mode === 'running' ? f.pause : f.mode === 'paused' ? f.resume : () => f.start(25)}
          style={styles.mainButton}
        />
        {active && <SecondaryButton title="Stop early" onPress={stop} style={styles.sideButton} />}
      </View>

      <View style={styles.group}>
        <Text style={styles.label}>Sound</Text>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {SOUNDS.map((s) => (
            <Chip key={s} label={s} selected={sound === s} onPress={() => pickSound(s)} style={styles.chip} />
          ))}
        </View>
      </View>

      <Pressable onPress={() => setBlockNote(true)} accessibilityRole="switch" accessibilityState={{ checked: false }} style={styles.blockCard}>
        <PhoneOff size={22} color={colors.textSoft} strokeWidth={2.2} />
        <View style={styles.blockText}>
          <Text style={styles.blockTitle}>Block distracting apps</Text>
          <Text style={styles.blockSub}>{blockNote ? 'Coming soon 🌱' : 'Instagram, TikTok, YouTube'}</Text>
        </View>
        <View style={styles.switch}>
          <View style={styles.knob} />
        </View>
      </Pressable>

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
  chips: { flexDirection: 'row', gap: 6 },
  chip: { flex: 1, paddingHorizontal: 4 },
  blockCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.card,
    padding: 14,
  },
  blockText: { flex: 1, gap: 2 },
  blockTitle: { fontFamily: font[700], fontSize: 15, color: colors.text },
  blockSub: { fontFamily: font[600], fontSize: 13, color: colors.textMuted },
  switch: { width: 52, height: 32, borderRadius: 16, backgroundColor: colors.line, padding: 3, justifyContent: 'center' },
  knob: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.textMuted },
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
  breakClock: { fontFamily: font[800], fontSize: 40, color: colors.text, fontVariant: ['tabular-nums'] },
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

