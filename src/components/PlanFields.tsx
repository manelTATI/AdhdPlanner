// The fields of one calendar entry: used to add or edit one, and for every line of a plan you check.
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Chip } from '@/components/ui';
import { WhenField } from '@/components/WhenField';
import { KIND } from '@/data/calendar';
import { BREAK_MIN, MAX_BLOCKS, type PlanItem, type Problem } from '@/data/planRules';
import type { DraftItem } from '@/data/store';
import { colors, font } from '@/theme';

const KINDS: PlanItem['kind'][] = ['task', 'exam', 'event', 'study'];

export function problemText(p: Problem): string {
  switch (p.type) {
    case 'title':
      return 'Give it a name.';
    case 'date':
      return 'Pick a date.';
    case 'past':
      return 'This day has passed. Pick another one.';
    case 'time':
      return 'The end should come after the start.';
    case 'overlap':
      return `Same time as “${p.with}”.`;
    case 'break':
      return `Leave a ${BREAK_MIN} minute break 🍵 next to “${p.with}”.`;
    case 'full':
      return `${MAX_BLOCKS} study blocks a day is plenty. Try another day.`;
  }
}

type Props = {
  value: DraftItem;
  onChange: (patch: Partial<DraftItem>) => void;
  problems: Problem[];
  /** False when the type can't change (the day of a task). */
  kinds?: PlanItem['kind'][];
};

export function PlanFields({ value, onChange, problems, kinds = KINDS }: Props) {
  const timed = value.kind !== 'task';
  return (
    <View style={styles.fields}>
      <TextInput
        style={styles.input}
        value={value.title}
        onChangeText={(title) => onChange({ title })}
        placeholder="Name"
        placeholderTextColor={colors.textMuted}
        maxLength={200}
        accessibilityLabel="Name"
        returnKeyType="done"
      />
      {kinds.length > 1 && (
        <View style={styles.row} accessibilityRole="radiogroup">
          {kinds.map((k) => (
            <Chip
              key={k}
              label={KIND[k].label}
              selected={value.kind === k}
              onPress={() => onChange(k === 'task' ? { kind: k, start: null, end: null } : { kind: k })}
              style={styles.kind}
            />
          ))}
        </View>
      )}
      <TextInput
        style={styles.input}
        value={value.subject}
        onChangeText={(subject) => onChange({ subject })}
        placeholder="Subject (it gets its own colour)"
        placeholderTextColor={colors.textMuted}
        maxLength={60}
        accessibilityLabel="Subject"
        returnKeyType="done"
      />
      <WhenField type="date" label="Date" value={value.date} onChange={(date) => onChange({ date, note: null })} />
      {timed && (
        <View style={styles.row}>
          <View style={styles.time}>
            <WhenField type="time" label="Start time" value={value.start} onChange={(start) => onChange(start ? { start } : { start, end: null })} />
          </View>
          <Text style={styles.to}>to</Text>
          <View style={styles.time}>
            <WhenField type="time" label="End time" value={value.end} onChange={(end) => onChange({ end })} />
          </View>
        </View>
      )}
      {problems.map((p, i) => (
        <Text key={i} style={[styles.problem, !p.blocking && styles.warning]} accessibilityLiveRegion="polite">
          {p.blocking ? '👉' : '⚠️'} {problemText(p)}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fields: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kind: { flex: 1, paddingHorizontal: 4 },
  time: { flex: 1, minWidth: 0 },
  to: { fontFamily: font[600], fontSize: 14, color: colors.textMuted },
  input: {
    height: 44,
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
  problem: { fontFamily: font[700], fontSize: 14, color: colors.catOrange },
  warning: { color: colors.textSoft },
});
