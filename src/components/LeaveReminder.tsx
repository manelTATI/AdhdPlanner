// "Remind me if I leave" on Focus: one tap turns it on (and asks for notifications), one tap turns it off.
import { Bell, BellOff } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useDistractions } from '@/data/distractions';
import { leaveSupport, turnOnLeaveReminder, type LeaveSupport } from '@/lib/leaveReminder';
import { colors, font, radius } from '@/theme';

const HINT: Record<Exclude<LeaveSupport, 'ok' | 'none'>, string> = {
  'needs-home-screen': 'Open ADHD Planner from your Home Screen icon to use this.',
  blocked: 'Notifications are off. Turn them on in Settings → Notifications → ADHD Planner.',
};

export function LeaveReminder() {
  const on = useDistractions((s) => s.leaveReminder);
  const setOn = useDistractions((s) => s.setLeaveReminder);
  const [support, setSupport] = useState<LeaveSupport>(leaveSupport);
  const [busy, setBusy] = useState(false);

  if (support === 'none') return null;

  const press = async () => {
    if (on) return setOn(false);
    if (support === 'needs-home-screen') return;
    setBusy(true);
    setSupport(await turnOnLeaveReminder());
    setBusy(false);
  };
  const hint = support === 'ok' ? null : HINT[support];
  const Icon = on ? Bell : BellOff;

  return (
    <Pressable
      onPress={press}
      disabled={busy}
      accessibilityRole="switch"
      accessibilityState={{ checked: on, disabled: busy }}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
    >
      <Icon size={22} color={on ? colors.green : colors.textSoft} strokeWidth={2.2} />
      <View style={styles.text}>
        <Text style={styles.title}>Remind me if I leave</Text>
        <Text style={styles.sub}>{hint ?? (on ? 'Mochi sends a notification if you leave during focus.' : 'A notification when you leave during focus.')}</Text>
      </View>
      <View style={[styles.pill, on && styles.pillOn]}>
        <Text style={[styles.pillText, on && styles.pillTextOn]}>{on ? 'On' : 'Off'}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.card,
    padding: 14,
  },
  text: { flex: 1, gap: 2 },
  title: { fontFamily: font[700], fontSize: 15, color: colors.text },
  sub: { fontFamily: font[600], fontSize: 13, lineHeight: 18, color: colors.textMuted },
  pill: { minWidth: 48, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.bgDeep, alignItems: 'center' },
  pillOn: { backgroundColor: colors.green },
  pillText: { fontFamily: font[800], fontSize: 13, color: colors.textSoft },
  pillTextOn: { color: colors.bgDeep },
});
