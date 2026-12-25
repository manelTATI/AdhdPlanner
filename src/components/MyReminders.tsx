// "My reminders" on the bell screen: medicine, chores and anything else, at the times you chose.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Check } from '@/components/icons';
import { Card, Chip, ProgressBar, SecondaryButton } from '@/components/ui';
import { entries } from '@/data/calendar';
import { goalsOf } from '@/data/goals';
import { calendarFile, planCalendar, REMINDER_KINDS, slotsOn, weekOf, type Reminder, type ReminderKind } from '@/data/reminderRules';
import { dayKey, useStore } from '@/data/store';
import { stepTick } from '@/lib/feedback';
import { needsCalendarFile, saveCalendar } from '@/lib/saveCalendar';
import { colors, font } from '@/theme';

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const KINDS = Object.keys(REMINDER_KINDS) as ReminderKind[];

export function MyReminders({ now }: { now: number }) {
  const reminders = useStore((s) => s.reminders);
  const deadlines = useStore((s) => s.deadlineReminders);
  const hasGoals = useStore((s) => goalsOf(s, dayKey()).length > 0);
  const hasPlan = useStore((s) => planCalendar(entries(s), now, null).length > 0);
  const [saved, setSaved] = useState(false);

  const toCalendar = async () => {
    const s = useStore.getState();
    setSaved(await saveCalendar(calendarFile(s.reminders, s.deadlineReminders ? goalsOf(s, dayKey()) : [], Date.now(), entries(s))));
  };

  return (
    <>
      <Text style={styles.section}>My reminders</Text>
      {reminders.map((r) => (
        <ReminderCard key={r.id} reminder={r} now={now} />
      ))}
      <Card style={styles.card}>
        <Text style={styles.title}>Add a reminder</Text>
        <View style={styles.row}>
          {KINDS.map((k) => (
            <Chip key={k} label={`${REMINDER_KINDS[k].emoji} ${REMINDER_KINDS[k].label}`} selected={false} onPress={() => router.push({ pathname: '/reminder', params: { kind: k } })} style={styles.chip} />
          ))}
        </View>
      </Card>
      <Card style={styles.card}>
        <Text style={styles.title}>Deadline reminders 🎓</Text>
        <Text style={styles.soft}>7, 3 and 1 day before each exam or deadline, and on the day.</Text>
        <View style={styles.row} accessibilityRole="radiogroup">
          <Chip label="On" selected={deadlines} onPress={() => useStore.setState({ deadlineReminders: true })} style={styles.chip} />
          <Chip label="Off" selected={!deadlines} onPress={() => useStore.setState({ deadlineReminders: false })} style={styles.chip} />
        </View>
      </Card>
      {needsCalendarFile && (reminders.length > 0 || hasPlan || (deadlines && hasGoals)) && (
        <Card style={styles.card}>
          <Text style={styles.title}>Ring even when this app is closed 📅</Text>
          <Text style={styles.soft}>Mochi can only ring while the app is open. Your phone&apos;s calendar can always ring, for your reminders and your plan. If you change something, change it there too.</Text>
          <SecondaryButton title="Put them in my calendar" onPress={toCalendar} />
          {saved && (
            <Text style={styles.soft} accessibilityLiveRegion="polite">
              Now open the file and choose your calendar 💚
            </Text>
          )}
        </Card>
      )}
    </>
  );
}

function ReminderCard({ reminder: r, now }: { reminder: Reminder; now: number }) {
  const ticks = useStore((s) => s.ticks);
  const tick = useStore((s) => s.tickReminder);
  const today = slotsOn([r], dayKey(new Date(now)));
  const week = weekOf(r, ticks, now);
  const days = r.days.length ? r.days.map((d) => DAY_NAMES[d]).join(', ') : 'Every day';
  return (
    <Card style={styles.card}>
      <Pressable
        onPress={() => router.push({ pathname: '/reminder', params: { id: r.id } })}
        accessibilityRole="button"
        accessibilityLabel={`${r.title}. Change`}
        style={({ pressed }) => [styles.head, pressed && { opacity: 0.85 }]}
      >
        <Text style={[styles.title, styles.flex]}>
          {REMINDER_KINDS[r.kind].emoji} {r.title}
        </Text>
        <Text style={styles.change}>Change</Text>
      </Pressable>
      <Text style={styles.soft}>{days}</Text>
      {today.length === 0 && <Text style={styles.soft}>At {r.times.join(' and ')}. Not today 🌱</Text>}
      {today.map((s) => {
        const at = ticks[s.key];
        const doneAt = at ? new Date(at) : null;
        return (
          <Pressable
            key={s.key}
            onPress={() => {
              if (!at) stepTick();
              tick(s.key, !at);
            }}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: !!at }}
            accessibilityLabel={`${r.title} at ${s.time}`}
            style={styles.slot}
          >
            <View style={[styles.tick, !!at && styles.tickOn]}>{at && <Check size={15} color={colors.bg} strokeWidth={3} />}</View>
            <Text style={styles.slotTime}>{s.time}</Text>
            {doneAt && (
              <Text style={styles.soft}>
                {r.kind === 'medicine' ? 'taken' : 'done'} at {String(doneAt.getHours()).padStart(2, '0')}:{String(doneAt.getMinutes()).padStart(2, '0')}
              </Text>
            )}
          </Pressable>
        );
      })}
      {week.total > 0 && (
        <View style={styles.week}>
          <ProgressBar kind="step" value={week.done / week.total} style={styles.flex} />
          <Text style={styles.soft}>
            {week.done} of {week.total} this week
          </Text>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  section: { fontFamily: font[800], fontSize: 16, color: colors.text },
  card: { gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 32 },
  flex: { flex: 1 },
  title: { fontFamily: font[800], fontSize: 16, color: colors.text },
  change: { fontFamily: font[800], fontSize: 13, color: colors.yellow },
  soft: { fontFamily: font[600], fontSize: 14, lineHeight: 20, color: colors.textSoft },
  row: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, paddingHorizontal: 4 },
  slot: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  tick: { width: 28, height: 28, borderRadius: 14, borderWidth: 2.5, borderColor: colors.ringIdle, alignItems: 'center', justifyContent: 'center' },
  tickOn: { backgroundColor: colors.green, borderColor: colors.green },
  slotTime: { fontFamily: font[800], fontSize: 16, color: colors.text },
  week: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
