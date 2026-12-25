// Add or edit one calendar entry. ?id=... edits it, ?date=... starts on that day.
// This is the only place where the date of an exam can change: you do it yourself, by hand.
import { router, useLocalSearchParams } from 'expo-router';
import { X } from '@/components/icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PlanFields } from '@/components/PlanFields';
import { PrimaryButton, Screen, SecondaryButton } from '@/components/ui';
import { entries, KIND } from '@/data/calendar';
import { saveRows, worldNow } from '@/data/mochi';
import { draftRows } from '@/data/mochiOps';
import { dayName } from '@/data/mochiWords';
import { checkItem, colorFor, isDate, type PlanItem } from '@/data/planRules';
import { dayKey, newId, useStore, type DraftItem, type RowChange } from '@/data/store';
import { colors, font } from '@/theme';

const leave = () => (router.canGoBack() ? router.back() : router.replace('/calendar'));

export default function CalendarItemScreen() {
  const params = useLocalSearchParams<{ id?: string; date?: string }>();
  const [old] = useState(() => entries(useStore.getState()).find((i) => i.id === params.id));
  const [draft, setDraft] = useState<DraftItem>(() => ({
    key: newId(),
    on: true,
    kind: old?.kind ?? 'exam',
    title: old?.title ?? '',
    subject: old?.subject ?? '',
    date: old?.date ?? (isDate(params.date) ? params.date : null),
    start: old?.start ?? null,
    end: old?.end ?? null,
    written: '',
    note: null,
  }));
  const [tried, setTried] = useState(false);
  const [asking, setAsking] = useState(false);
  const tasks = useStore((s) => s.tasks);
  const calendar = useStore((s) => s.calendar);

  const today = dayKey();
  const others = entries({ tasks, calendar }).filter((i) => i.id !== old?.id && !i.done);
  // An old entry may keep its old day; a new day must be today or later.
  const all = checkItem(draft, others, today).filter((p) => !(p.type === 'past' && old?.date === draft.date));
  const needsDate = draft.kind === 'task' && !draft.date && !!old;
  const blocked = all.some((p) => p.blocking) || needsDate;
  // Before the first try to save, only show what is about the day and time.
  const shown = tried ? all : all.filter((p) => p.type !== 'title' && p.type !== 'date');

  const save = () => {
    setTried(true);
    if (blocked) return;
    const line = `${KIND[draft.kind].emoji} ${draft.title.trim()}${draft.date ? ` → ${dayName(draft.date)}${draft.start ? `, ${draft.start}` : ''}` : ''}`;
    if (!old) saveRows('calendar', draftRows([draft], worldNow()), [line]);
    else {
      const s = useStore.getState();
      const before = s.calendar.find((i) => i.id === old.id);
      if (!before || !draft.date) return leave();
      const title = draft.title.trim();
      const subject = draft.subject.trim();
      const after: PlanItem = {
        ...before,
        kind: draft.kind,
        title,
        subject,
        color: colorFor(subject, s.calendar.filter((i) => i.id !== old.id)),
        date: draft.date,
        start: draft.start,
        end: draft.end,
      };
      const rows: RowChange[] = [{ table: 'calendar_items', id: old.id, before, after }];
      const task = s.tasks.find((t) => t.id === before.taskId);
      if (task && task.title !== title) rows.push({ table: 'tasks', id: task.id, before: task, after: { ...task, title } });
      saveRows('calendar', rows, [line]);
    }
    leave();
  };

  const remove = () => {
    if (!asking) return setAsking(true);
    const before = useStore.getState().calendar.find((i) => i.id === old?.id);
    if (before) saveRows('calendar', [{ table: 'calendar_items', id: before.id, before, after: null }], [`🗑️ ${old?.title}`]);
    leave();
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <View style={styles.header}>
        <Pressable onPress={leave} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
          <X size={22} color={colors.text} strokeWidth={2.2} />
        </Pressable>
        <Text style={styles.title} accessibilityRole="header">
          {old ? 'Change' : 'Add to calendar'}
        </Text>
        <View style={styles.close0} />
      </View>
      <PlanFields
        value={draft}
        onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
        problems={shown}
        kinds={old ? (old.taskId ? [old.kind] : ['exam', 'event', 'study']) : undefined}
      />
      <PrimaryButton title="Save" onPress={save} />
      {old && <SecondaryButton title={asking ? 'Tap again to delete' : old.kind === 'task' ? 'Take off the calendar' : 'Delete'} onPress={remove} />}
      {old?.kind === 'task' && <Text style={styles.hint}>The task itself stays in your list.</Text>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  close0: { width: 44 },
  title: { fontFamily: font[800], fontSize: 18, color: colors.text },
  hint: { fontFamily: font[600], fontSize: 14, color: colors.textSoft, textAlign: 'center' },
});
