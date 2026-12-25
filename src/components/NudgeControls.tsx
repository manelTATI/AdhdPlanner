// Nudge settings used on both the Nudges screen and Settings: how often, and quiet hours.
import { Minus, Plus } from '@/components/icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/ui';
import { useStore, type NudgeFrequency } from '@/data/store';
import { colors, font } from '@/theme';

const FREQUENCIES: { value: NudgeFrequency; label: string }[] = [
  { value: 'rarely', label: 'Rarely' },
  { value: 'a_little', label: 'A little' },
  { value: 'off', label: 'Off' },
];
const FREQUENCY_HINT: Record<NudgeFrequency, string> = {
  rarely: 'One gentle nudge a day.',
  a_little: 'Up to 3 gentle nudges a day.',
  off: 'No nudges from Mochi. Your own reminders still come.',
};

export function FrequencyPicker() {
  const frequency = useStore((s) => s.nudges.frequency);
  const setNudges = useStore((s) => s.setNudges);
  return (
    <>
      <Text style={styles.question}>How often can Mochi nudge you?</Text>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {FREQUENCIES.map((f) => (
          <Chip key={f.value} label={f.label} selected={frequency === f.value} onPress={() => setNudges({ frequency: f.value })} style={styles.chip} />
        ))}
      </View>
      <Text style={styles.hint}>{FREQUENCY_HINT[frequency]}</Text>
    </>
  );
}

/** Move an 'HH:MM' time by some minutes, wrapping around midnight. */
function shiftTime(time: string, minutes: number) {
  const [h, m] = time.split(':').map(Number);
  const total = (((h * 60 + m + minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function QuietHours() {
  const nudges = useStore((s) => s.nudges);
  const setNudges = useStore((s) => s.setNudges);
  return (
    <>
      <Text style={styles.hint}>No nudges from Mochi in this time. Your own reminders still come.</Text>
      <TimeStepper label="From" value={nudges.quietStart} other={nudges.quietEnd} onChange={(quietStart) => setNudges({ quietStart })} />
      <TimeStepper label="To" value={nudges.quietEnd} other={nudges.quietStart} onChange={(quietEnd) => setNudges({ quietEnd })} />
    </>
  );
}

function TimeStepper({ label, value, other, onChange }: { label: string; value: string; other: string; onChange: (v: string) => void }) {
  // From and To are never the same: step over the other one.
  const step = (minutes: number) => {
    const next = shiftTime(value, minutes);
    onChange(next === other ? shiftTime(next, minutes) : next);
  };
  return (
    <Stepper
      label={label}
      value={value}
      onLess={() => step(-30)}
      onMore={() => step(30)}
      lessLabel={`${label} 30 minutes earlier`}
      moreLabel={`${label} 30 minutes later`}
    />
  );
}

type StepperProps = { label: string; value: string; onLess: () => void; onMore: () => void; lessLabel: string; moreLabel: string };

/** A label, then − value + with 44 px buttons. */
export function Stepper({ label, value, onLess, onMore, lessLabel, moreLabel }: StepperProps) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Pressable onPress={onLess} accessibilityRole="button" accessibilityLabel={lessLabel} style={({ pressed }) => [styles.step, pressed && styles.pressed]}>
        <Minus size={20} color={colors.text} strokeWidth={2.2} />
      </Pressable>
      <Text style={styles.value} accessibilityLiveRegion="polite" accessibilityLabel={`${label} ${value}`}>
        {value}
      </Text>
      <Pressable onPress={onMore} accessibilityRole="button" accessibilityLabel={moreLabel} style={({ pressed }) => [styles.step, pressed && styles.pressed]}>
        <Plus size={20} color={colors.text} strokeWidth={2.2} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  question: { fontFamily: font[700], fontSize: 14, color: colors.textMuted },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1 },
  hint: { fontFamily: font[600], fontSize: 14, lineHeight: 20, color: colors.textSoft },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { flex: 1, fontFamily: font[700], fontSize: 16, color: colors.text },
  step: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { backgroundColor: 'rgba(123,211,137,0.1)' },
  value: { width: 64, textAlign: 'center', fontFamily: font[800], fontSize: 18, color: colors.text, fontVariant: ['tabular-nums'] },
});
