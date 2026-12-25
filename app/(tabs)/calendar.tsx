// Two views. Whole plan: every day in order with its main task. Today: today big, the next 7 days small, one colour per subject, and days left for exams.
// "Fix my day" re-plans the study blocks with the app's own rules, so it works without AI.
import { router } from 'expo-router';
import { Check, Plus } from '@/components/icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TAB_SCROLL_BOTTOM } from '@/components/MiniPlayer';
import { MochiCard } from '@/components/MochiCard';
import { Card, Chip, ProgressBar, Screen, SecondaryButton } from '@/components/ui';
import { WhenField } from '@/components/WhenField';
import { pickMain } from '@/data/mainTask';
import { calendarView, KIND, type Entry } from '@/data/calendar';
import { goalsOf, type Goal } from '@/data/goals';
import { leftText } from '@/data/reminderRules';
import { runCalls } from '@/data/mochi';
import { dayName } from '@/data/mochiWords';
import { isTime, span, toMin, type Energy } from '@/data/planRules';
import { dayKey, selectDay, useStore } from '@/data/store';
import { stepTick } from '@/lib/feedback';
import { colors, font, radius, space, subjectColor } from '@/theme';

const ENERGY: { value: Energy; label: string }[] = [
  { value: 'low', label: '🌙 Low' },
  { value: 'okay', label: '🌤️ Okay' },
  { value: 'high', label: '☀️ High' },
];

const edit = (i: Entry) => router.push({ pathname: '/calendar-item', params: { id: i.id } });

/** Done, or not done after all. An entry of a task ticks the task itself. */
function toggleDone(i: Entry) {
  const s = useStore.getState();
  if (!i.done) stepTick();
  if (i.taskId && s.tasks.some((t) => t.id === i.taskId)) {
    if (i.done) s.undoTask(i.taskId);
    else s.completeTask(i.taskId);
    return;
  }
  const before = s.calendar.find((c) => c.id === i.id);
  if (before) s.applyRows([{ table: 'calendar_items', id: i.id, before, after: { ...before, doneAt: i.done ? null : new Date().toISOString() } }]);
}

export default function CalendarScreen() {
  const tasks = useStore((s) => s.tasks);
  const calendar = useStore((s) => s.calendar);
  const savedDay = useStore((s) => s.day);
  const day = selectDay({ day: savedDay });
  const applyRows = useStore((s) => s.applyRows);
  const [say, setSay] = useState<string | null>(null);
  const [whole, setWhole] = useState(false);

  const today = dayKey();
  const view = calendarView({ tasks, calendar }, today);
  const sessions = useStore((s) => s.sessions);
  const goals = goalsOf({ tasks, calendar, sessions }, today);
  const main = pickMain({ tasks, calendar }, today);
  const anytime = view.anytime.filter((t) => t.id !== main?.task?.id);
  const empty = !main && view.today.length === 0 && anytime.length === 0;

  const setDay = (patch: { wake?: string | null; energy?: Energy | null }) =>
    applyRows([{ table: 'day', id: 'day', before: day, after: { ...day, ...patch } }]);
  const fixDay = () => setSay(runCalls('calendar', [{ name: 'replan_day', args: { wake: day.wake } }], {}, [], 'en'));

  return (
    <Screen scroll contentStyle={styles.content}>
      <View style={styles.between}>
        <Text style={styles.title} accessibilityRole="header">
          Calendar
        </Text>
        <Pressable
          onPress={() => router.push('/calendar-item')}
          accessibilityRole="button"
          accessibilityLabel="Add to calendar"
          hitSlop={4}
          style={({ pressed }) => [styles.add, pressed && { opacity: 0.85 }]}
        >
          <Plus size={16} color={colors.bg} strokeWidth={2.6} />
          <Text style={styles.addText}>Add</Text>
        </Pressable>
      </View>

      <View style={styles.energy} accessibilityRole="tablist">
        <Chip label="Today" selected={!whole} onPress={() => setWhole(false)} style={styles.energyChip} />
        <Chip label="Whole plan" selected={whole} onPress={() => setWhole(true)} style={styles.energyChip} />
      </View>
      <MochiCard id="calendar" closable />
      <SecondaryButton title="Help me reschedule 🐾" onPress={() => router.navigate('/brain-dump')} accessibilityLabel="Help me reschedule, with Mochi" />

      {/* Today, big */}
      {!whole && <Card big style={styles.today}>
        <View style={styles.between}>
          <Text style={styles.todayTitle}>Today</Text>
          <Text style={styles.muted}>{dayName(today, 'en', true)}</Text>
        </View>
        {main && (
          <Text style={[styles.main, main.done && styles.done]}>
            ⭐ {main.title}
          </Text>
        )}
        {view.today.map((i, n) => (
          <View key={i.id} style={styles.stack}>
            <BreakLine before={view.today[n - 1]} after={i} />
            <BigRow item={i} />
          </View>
        ))}
        {anytime.length > 0 && <Text style={styles.label}>Any time today</Text>}
        {anytime.map((t) => (
          <Text key={t.id} style={styles.anytime} numberOfLines={2}>
            {t.emoji} {t.title}
          </Text>
        ))}
        {empty && <Text style={styles.soft}>Nothing planned. A free day counts too 🌱</Text>}

        <View style={styles.dayRow}>
          <Text style={[styles.label, styles.flex]}>I woke up at</Text>
          <View style={styles.wake}>
            <WhenField type="time" label="Wake-up time" value={day.wake} onChange={(wake) => setDay({ wake })} />
          </View>
        </View>
        <View style={styles.energy} accessibilityRole="radiogroup" accessibilityLabel="Energy">
          {ENERGY.map((e) => (
            <Chip key={e.value} label={e.label} selected={day.energy === e.value} onPress={() => setDay({ energy: day.energy === e.value ? null : e.value })} style={styles.energyChip} />
          ))}
        </View>
        <SecondaryButton title="Fix my day" onPress={fixDay} disabled={!isTime(day.wake)} accessibilityLabel="Fix my day from when I woke up" />
        {say && (
          <Text style={styles.soft} accessibilityLiveRegion="polite">
            {say}
          </Text>
        )}
      </Card>}

      {/* Exams and deadlines, with how far you are */}
      {goals.length > 0 && (
        <>
          <Text style={styles.section}>My goals</Text>
          <View style={styles.exams}>
            {goals.map((g) => (
              <GoalRow key={g.id} goal={g} />
            ))}
          </View>
        </>
      )}

      {/* The whole plan, day by day */}
      {whole && (
        <Card style={styles.week}>
          {view.whole.map((d) => (
            <View key={d.date} style={styles.planDay}>
              <Text style={styles.weekDayText}>{d.date === today ? 'Today' : dayName(d.date, 'en', true)}</Text>
              {(d.main ?? (d.date === today ? main : null)) && (
                <Text style={styles.planMain}>⭐ {d.main?.title ?? main?.title}</Text>
              )}
              {d.items.map((i) => (
                <SmallRow key={i.id} item={i} />
              ))}
            </View>
          ))}
          {view.whole.length === 0 && <Text style={styles.soft}>No dates yet. Tap Add, or send Mochi a photo of your plan 🐾</Text>}
        </Card>
      )}

      {/* Next 7 days, small */}
      {!whole && <Text style={styles.section}>Next 7 days</Text>}
      {!whole && <Card style={styles.week}>
        {view.week.map((d) => (
          <View key={d.date} style={styles.weekRow}>
            <Pressable
              onPress={() => router.push({ pathname: '/calendar-item', params: { date: d.date } })}
              accessibilityRole="button"
              accessibilityLabel={`Add on ${dayName(d.date, 'en', true)}`}
              hitSlop={4}
              style={styles.weekDay}
            >
              <Text style={styles.weekDayText}>{dayName(d.date)}</Text>
            </Pressable>
            <View style={styles.flex}>
              {d.items.map((i) => (
                <SmallRow key={i.id} item={i} />
              ))}
              {d.items.length === 0 && <Text style={styles.free}>free</Text>}
            </View>
          </View>
        ))}
      </Card>}

      {!whole && <SmallList title="Later" items={view.later} />}
      <SmallList title="Still here, no rush 💚" items={view.earlier} />
    </Screen>
  );
}

function GoalRow({ goal: g }: { goal: Goal }) {
  const left = leftText(g.days);
  const progress = g.percent === null ? 'Nothing to count yet. Add steps or a study block' : `${g.percent}% · ${g.done} of ${g.total} done`;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/calendar-item', params: { id: g.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${KIND[g.kind].label}: ${g.title}, ${dayName(g.date, 'en', true)}, ${left}. ${progress}. Change`}
      style={({ pressed }) => [styles.exam, { borderLeftColor: subjectColor(g.color) }, pressed && { opacity: 0.85 }]}
    >
      <View style={styles.goalTop}>
        <View style={styles.flex}>
          <Text style={styles.rowTitle} numberOfLines={2}>
            {g.emoji} {g.title}
          </Text>
          <Text style={styles.muted}>
            {dayName(g.date)}
            {g.start ? `, ${g.start}` : ''}
            {g.subject ? ` · ${g.subject}` : ''}
          </Text>
        </View>
        <Text style={[styles.left, { color: g.color >= 0 ? subjectColor(g.color) : colors.text }]}>{left}</Text>
      </View>
      <ProgressBar kind="step" value={(g.percent ?? 0) / 100} />
      <Text style={styles.small}>
        {progress}
        {g.pomos > 0 ? ` · 🍅 ${g.pomos}` : ''}
      </Text>
    </Pressable>
  );
}

/** 🍵 between two study blocks. */
function BreakLine({ before, after }: { before: Entry | undefined; after: Entry }) {
  const a = before && span(before);
  const b = span(after);
  if (!a || !b || before.kind !== 'study' || after.kind !== 'study') return null;
  const gap = b[0] - a[1];
  if (gap < 5 || gap > 60) return null;
  return <Text style={styles.break}>🍵 {gap} min break</Text>;
}

function BigRow({ item: i }: { item: Entry }) {
  const canTick = i.kind === 'study' || i.kind === 'task';
  const minutes = i.start && i.end ? toMin(i.end) - toMin(i.start) : 0;
  return (
    <Pressable
      onPress={() => edit(i)}
      accessibilityRole="button"
      accessibilityLabel={`${KIND[i.kind].label}: ${i.title}${i.start ? `, ${i.start}` : ''}. Change`}
      style={({ pressed }) => [styles.big, { borderLeftColor: subjectColor(i.color) }, pressed && { opacity: 0.85 }]}
    >
      <View style={styles.time}>
        <Text style={styles.timeText}>{i.start ?? '·'}</Text>
        {minutes > 0 && <Text style={styles.small}>{minutes} min</Text>}
      </View>
      <View style={styles.flex}>
        <Text style={[styles.rowTitle, i.done && styles.done]} numberOfLines={2}>
          {i.emoji} {i.title}
        </Text>
        <Text style={styles.small}>
          {KIND[i.kind].label}
          {i.subject ? ` · ${i.subject}` : ''}
        </Text>
      </View>
      {canTick && (
        <Pressable
          onPress={() => toggleDone(i)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: i.done }}
          accessibilityLabel={`Mark ${i.title} as done`}
          hitSlop={10}
          style={[styles.tick, i.done && styles.tickOn]}
        >
          {i.done && <Check size={15} color={colors.bg} strokeWidth={3} />}
        </Pressable>
      )}
    </Pressable>
  );
}

function SmallRow({ item: i, withDate }: { item: Entry; withDate?: boolean }) {
  return (
    <Pressable
      onPress={() => edit(i)}
      accessibilityRole="button"
      accessibilityLabel={`${KIND[i.kind].label}: ${i.title}, ${dayName(i.date, 'en', true)}. Change`}
      style={({ pressed }) => [styles.smallRow, pressed && { opacity: 0.85 }]}
    >
      <View style={[styles.dot, { backgroundColor: subjectColor(i.color) }]} />
      <Text style={[styles.smallTitle, i.done && styles.done]} numberOfLines={1}>
        {i.kind === 'exam' ? '🎓 ' : ''}
        {i.title}
      </Text>
      <Text style={styles.small}>{withDate ? dayName(i.date) : (i.start ?? '')}</Text>
    </Pressable>
  );
}

function SmallList({ title, items }: { title: string; items: Entry[] }) {
  if (!items.length) return null;
  return (
    <>
      <Text style={styles.section}>{title}</Text>
      <Card>
        {items.map((i) => (
          <SmallRow key={i.id} item={i} withDate />
        ))}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.gap, paddingBottom: TAB_SCROLL_BOTTOM },
  flex: { flex: 1, minWidth: 0 },
  stack: { gap: 8 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { fontFamily: font[800], fontSize: 24, color: colors.text },
  add: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: colors.yellow },
  addText: { fontFamily: font[800], fontSize: 14, color: colors.bg },
  today: { gap: 10 },
  todayTitle: { fontFamily: font[800], fontSize: 22, color: colors.text },
  muted: { fontFamily: font[600], fontSize: 13, color: colors.textMuted },
  soft: { fontFamily: font[600], fontSize: 15, color: colors.textSoft },
  label: { fontFamily: font[700], fontSize: 14, color: colors.textMuted },
  anytime: { fontFamily: font[700], fontSize: 16, color: colors.text, paddingLeft: 4 },
  big: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 60,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderLeftWidth: 6,
    backgroundColor: colors.bgDeep,
  },
  time: { width: 50 },
  timeText: { fontFamily: font[800], fontSize: 16, color: colors.text, fontVariant: ['tabular-nums'] },
  rowTitle: { fontFamily: font[700], fontSize: 16, color: colors.text },
  small: { fontFamily: font[600], fontSize: 12, color: colors.textMuted },
  done: { color: colors.textMuted, textDecorationLine: 'line-through' },
  tick: { width: 26, height: 26, borderRadius: 13, borderWidth: 2.5, borderColor: colors.ringIdle, alignItems: 'center', justifyContent: 'center' },
  tickOn: { backgroundColor: colors.green, borderColor: colors.green },
  break: { fontFamily: font[700], fontSize: 13, color: colors.textSoft, paddingLeft: 18 },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  wake: { width: 130 },
  energy: { flexDirection: 'row', gap: 6 },
  energyChip: { flex: 1, paddingHorizontal: 4 },
  section: { fontFamily: font[800], fontSize: 16, color: colors.text },
  exams: { gap: 8 },
  goalTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  exam: {
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderLeftWidth: 6,
    backgroundColor: colors.card,
  },
  left: { fontFamily: font[800], fontSize: 15 },
  main: { fontFamily: font[800], fontSize: 18, color: colors.text },
  planDay: { gap: 2, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  planMain: { fontFamily: font[800], fontSize: 16, color: colors.text, paddingVertical: 4 },
  week: { gap: 4, paddingVertical: 8 },
  weekRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  weekDay: { width: 78, minHeight: 32, justifyContent: 'center' },
  weekDayText: { fontFamily: font[800], fontSize: 13, color: colors.textSoft },
  free: { fontFamily: font[600], fontSize: 13, color: colors.textMuted, lineHeight: 32 },
  smallRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  smallTitle: { flex: 1, fontFamily: font[700], fontSize: 14, color: colors.text },
});
