// The small floating timer: on every tab except Focus while a round or a break is going.
// It sits just above the mini player. Tap it to open Focus.
import { router, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ExternalLink, Pause, Play } from '@/components/icons';
import { PLAYER_HEIGHT } from '@/components/MiniPlayer';
import { tabBarHeight } from '@/components/TabBar';
import { focusDuration, formatClock, MIN, timeLeft, useClock, useFocus } from '@/data/focus';
import { useStore } from '@/data/store';
import { canFloat, openFloatingTimer } from '@/lib/floatingTimer';
import { useSafeInsets } from '@/lib/safeArea';
import { colors, font } from '@/theme';

const HEIGHT = 52;
/** Room it takes above the mini player (for screens with something fixed at the bottom). */
export const TIMER_WIDGET_ROOM = HEIGHT + 8;

export function useTimerWidgetOn() {
  const path = usePathname();
  const active = useFocus((f) => f.mode !== 'idle');
  return active && path !== '/focus';
}

export function TimerWidget() {
  const on = useTimerWidgetOn();
  return on ? <Widget /> : null;
}

function Widget() {
  const insets = useSafeInsets();
  const f = useFocus();
  const now = useClock((c) => c.now);
  const title = useStore((s) => s.tasks.find((t) => t.id === f.taskId)?.title);
  const left = timeLeft(f, now);
  const total = f.mode === 'break' ? f.breakMin * MIN : focusDuration(f.kind);
  const onBreak = f.mode === 'break';
  const label = onBreak ? (left > 0 ? 'Break' : 'Break is over. Ready when you are') : f.mode === 'started' ? 'Nice, you started!' : f.mode === 'paused' ? 'Paused' : (title ?? 'Just focusing');
  const canPause = f.mode === 'running' || f.mode === 'paused';

  return (
    <View style={[styles.box, { bottom: tabBarHeight(insets.bottom) + 10 + PLAYER_HEIGHT + 8 }]}>
      <Pressable
        onPress={() => router.navigate('/focus')}
        accessibilityRole="button"
        accessibilityLabel={`Timer: ${Math.ceil(left / MIN)} min left. ${label}. Open Focus`}
        style={styles.info}
      >
        <Text style={styles.time}>
          {onBreak ? '🍵' : '🌱'} {formatClock(left)}
        </Text>
        <Text style={styles.label} numberOfLines={1}>
          {label}
        </Text>
      </Pressable>
      {canFloat() && (
        <Pressable onPress={() => void openFloatingTimer()} accessibilityRole="button" accessibilityLabel="Keep the timer on top of other apps" style={styles.button}>
          <ExternalLink size={19} color={colors.text} strokeWidth={2.2} />
        </Pressable>
      )}
      {canPause && (
        <Pressable
          onPress={f.mode === 'running' ? f.pause : f.resume}
          accessibilityRole="button"
          accessibilityLabel={f.mode === 'running' ? 'Pause the timer' : 'Keep going'}
          style={styles.button}
        >
          {f.mode === 'running' ? <Pause size={20} color={colors.yellow} fill={colors.yellow} /> : <Play size={20} color={colors.yellow} fill={colors.yellow} />}
        </Pressable>
      )}
      <View style={[styles.progress, { width: `${Math.max(0, Math.min(1, 1 - left / total)) * 100}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    position: 'absolute',
    left: 20,
    right: 20,
    height: HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    paddingRight: 6,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.yellow,
    backgroundColor: colors.bgDeep,
    boxShadow: '0px 8px 22px rgba(0,0,0,0.35)',
    overflow: 'hidden',
    userSelect: 'none',
  },
  info: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  time: { fontFamily: font[800], fontSize: 20, color: colors.text, fontVariant: ['tabular-nums'] },
  label: { flex: 1, fontFamily: font[700], fontSize: 14, color: colors.textSoft },
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  progress: { position: 'absolute', left: 0, bottom: 0, height: 3, backgroundColor: colors.yellow },
});
