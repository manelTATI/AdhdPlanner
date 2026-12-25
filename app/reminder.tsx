// Add or change one of your own reminders. ?id=... changes it, ?kind=... starts a new one.
// It stays on this device: no sync, and the AI never sees it.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { X } from '@/components/icons';
import { DAY_NAMES } from '@/components/MyReminders';
import { Chip, PrimaryButton, Screen, SecondaryButton } from '@/components/ui';
import { WhenField } from '@/components/WhenField';
import { useNudges } from '@/data/nudges';
import { isTime } from '@/data/planRules';
import { REMINDER_KINDS, type ReminderKind } from '@/data/reminderRules';
import { newId, useStore } from '@/data/store';
import { colors, font } from '@/theme';

const MAX_TIMES = 4;
const HINT: Record<ReminderKind, string> = { medicine: 'Name, only you see it', chore: 'Take out the bins', other: 'Call grandma' };
const leave = () => (router.canGoBack() ? router.back() : router.replace('/nudges'));

export default function ReminderScreen() {
  const params = useLocalSearchParams<{ id?: string; kind?: string }>();
  const [old] = useState(() => useStore.getState().reminders.find((r) => r.id === params.id));
  const kind: ReminderKind = old?.kind ?? (params.kind === 'medicine' || params.kind === 'chore' ? params.kind : 'other');
  const [title, setTitle] = useState(old?.title ?? '');
  const [times, setTimes] = useState<(string | null)[]>(old?.times ?? [null]);
  const [days, setDays] = useState<number[]>(old?.days ?? []);
  const [problem, setProblem] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  const toggleDay = (d: number) =>
    setDays((now) => {
      const next = now.includes(d) ? now.filter((x) => x !== d) : [...now, d].sort();
      return next.length === 7 ? [] : next;
    });

  const save = () => {
    if (!title.trim()) return setProblem('Give it a name first');
    const good = [...new Set(times.filter(isTime))].sort();
    if (!good.length || times.some((t) => t && !isTime(t))) return setProblem('Pick a time, like 08:00');
    const same = old && old.times.join() === good.join() && old.days.join() === days.join();
    const now = Date.now();
    useStore.getState().saveReminder({
      id: old?.id ?? newId(),
      kind,
      title: title.trim(),
      times: good,
      days,
      since: same ? old.since : now - (now % 60_000),
    });
    // The first reminder is a good moment to offer phone notifications (the card explains it first).
    if (!old) useNudges.setState({ explainerDismissed: false });
    leave();
  };

  const remove = () => {
    if (!old) return;
    if (!asking) return setAsking(true);
    useStore.getState().removeReminder(old.id);
    leave();
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <View style={styles.header}>
        <Pressable onPress={leave} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
          <X size={22} color={colors.text} strokeWidth={2.2} />
        </Pressable>
        <Text style={styles.title} accessibilityRole="header">
          {REMINDER_KINDS[kind].emoji} {REMINDER_KINDS[kind].label}
        </Text>
        <View style={styles.side} />
      </View>
      <TextInput
        style={styles.input}
        value={title}
        onChangeText={setTitle}
        placeholder={HINT[kind]}
        placeholderTextColor={colors.textMuted}
        maxLength={80}
        accessibilityLabel="Name"
        returnKeyType="done"
      />
      <Text style={styles.label}>Time</Text>
      {times.map((t, i) => (
        <View key={i} style={styles.row}>
          <View style={styles.flex}>
            <WhenField type="time" label={`Time ${i + 1}`} value={t} onChange={(v) => setTimes((all) => all.map((x, n) => (n === i ? v : x)))} />
          </View>
          {times.length > 1 && (
            <Pressable onPress={() => setTimes((all) => all.filter((_, n) => n !== i))} accessibilityRole="button" accessibilityLabel={`Remove time ${i + 1}`} style={styles.close}>
              <X size={18} color={colors.text} strokeWidth={2.2} />
            </Pressable>
          )}
        </View>
      ))}
      {times.length < MAX_TIMES && <SecondaryButton title="Add another time" onPress={() => setTimes((all) => [...all, null])} />}
      <Text style={styles.label}>Days</Text>
      <Chip label="Every day" selected={days.length === 0} onPress={() => setDays([])} />
      <View style={styles.days}>
        {DAY_NAMES.map((name, d) => (
          <Chip key={name} label={name} selected={days.includes(d)} onPress={() => toggleDay(d)} style={styles.day} />
        ))}
      </View>
      {kind === 'medicine' && <Text style={styles.hint}>Use the times your doctor or pharmacist gave you. This stays on this device, and the AI never sees it.</Text>}
      {problem && (
        <Text style={styles.problem} accessibilityLiveRegion="polite">
          👉 {problem}
        </Text>
      )}
      <PrimaryButton title="Save" onPress={save} />
      {old && <SecondaryButton title={asking ? 'Tap again to delete' : 'Delete'} onPress={remove} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  side: { width: 44 },
  title: { fontFamily: font[800], fontSize: 18, color: colors.text },
  label: { fontFamily: font[700], fontSize: 14, color: colors.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1, minWidth: 0 },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  day: { flexGrow: 1, flexBasis: '22%', paddingHorizontal: 4 },
  input: {
    height: 48,
    backgroundColor: colors.bgDeep,
    borderWidth: 2,
    borderColor: colors.line,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontFamily: font[600],
    fontSize: 16,
    color: colors.text,
    outlineWidth: 0,
  },
  hint: { fontFamily: font[600], fontSize: 14, lineHeight: 20, color: colors.textSoft },
  problem: { fontFamily: font[700], fontSize: 15, color: colors.catOrange },
});
