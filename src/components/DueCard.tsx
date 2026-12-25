// "Now": reminders whose time has come. They stay at the top of Today until you tick them.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/ui';
import { dueNow, REMINDER_KINDS, type Slot } from '@/data/reminderRules';
import { useStore } from '@/data/store';
import { stepTick } from '@/lib/feedback';
import { useMinute } from '@/lib/useMinute';
import { colors, font, radius } from '@/theme';

const LATE_MS = 60 * 60_000;

export function DueCard() {
  const now = useMinute();
  const reminders = useStore((s) => s.reminders);
  const ticks = useStore((s) => s.ticks);
  const laters = useStore((s) => s.laters);
  const tick = useStore((s) => s.tickReminder);
  const later = useStore((s) => s.laterReminder);
  const [last, setLast] = useState<Slot | null>(null);
  const due = dueNow({ reminders, ticks, laters }, now);
  const justDone = last && ticks[last.key] ? last : null;
  if (!due.length && !justDone) return null;

  return (
    <Card big style={styles.card}>
      <Text style={styles.label}>🔔 {due.length ? 'Now' : 'Done 💚'}</Text>
      {due.map((s) => {
        const r = s.reminder;
        const done = r.kind === 'medicine' ? 'Taken ✓' : 'Done ✓';
        return (
          <View key={s.key} style={styles.item}>
            <Text style={styles.title}>
              {REMINDER_KINDS[r.kind].emoji} {r.title} <Text style={styles.time}>{s.time}</Text>
            </Text>
            {r.kind === 'medicine' && now - s.at > LATE_MS && <Text style={styles.soft}>Late? Check the leaflet or ask your pharmacist.</Text>}
            <View style={styles.row}>
              <Pressable
                onPress={() => {
                  stepTick();
                  tick(s.key, true);
                  setLast(s);
                }}
                accessibilityRole="button"
                accessibilityLabel={`${done.slice(0, -2)}: ${r.title}`}
                style={({ pressed }) => [styles.button, styles.done, pressed && { opacity: 0.85 }]}
              >
                <Text style={styles.doneText}>{done}</Text>
              </Pressable>
              <Pressable
                onPress={() => later(s.key)}
                accessibilityRole="button"
                accessibilityLabel={`In 30 min: ${r.title}`}
                style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}
              >
                <Text style={styles.laterText}>In 30 min</Text>
              </Pressable>
            </View>
          </View>
        );
      })}
      {justDone && (
        <View style={styles.undoRow}>
          <Text style={[styles.soft, styles.flex]} numberOfLines={1}>
            ✓ {justDone.reminder.title}
          </Text>
          <Pressable onPress={() => tick(justDone.key, false)} accessibilityRole="button" accessibilityLabel={`Undo ${justDone.reminder.title}`} style={styles.undo}>
            <Text style={styles.undoText}>Undo</Text>
          </Pressable>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12, borderColor: colors.catOrange },
  label: { fontFamily: font[800], fontSize: 14, color: colors.catOrange },
  item: { gap: 8 },
  title: { fontFamily: font[800], fontSize: 18, color: colors.text },
  time: { fontFamily: font[700], fontSize: 14, color: colors.textMuted },
  soft: { fontFamily: font[600], fontSize: 14, color: colors.textSoft },
  row: { flexDirection: 'row', gap: 10 },
  button: { flex: 1, height: 48, borderRadius: radius.button, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  done: { backgroundColor: colors.yellow, borderColor: colors.yellow },
  doneText: { fontFamily: font[800], fontSize: 16, color: colors.bg },
  laterText: { fontFamily: font[800], fontSize: 15, color: colors.text },
  undoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1 },
  undo: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  undoText: { fontFamily: font[700], fontSize: 15, color: colors.text, textDecorationLine: 'underline' },
});
