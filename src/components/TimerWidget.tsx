// The small timer: takes the place of the mini player on every tab except Focus while a round or a break is going.
// Tap it to open Focus. The music button stays, so you can still play or pause the sound.
import { router, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ExternalLink, Music, Pause, Play } from '@/components/icons';
import { workLabel } from '@/data/calendar';
import { focusDuration, formatClock, MIN, timeLeft, useClock, useFocus } from '@/data/focus';
import { usePlayer } from '@/data/player';
import { useStore } from '@/data/store';
import { canFloat, openFloatingTimer } from '@/lib/floatingTimer';
import { colors, font } from '@/theme';

export function useTimerWidgetOn() {
  const path = usePathname();
  const active = useFocus((f) => f.mode !== 'idle');
  return active && path !== '/focus';
}

export function TimerRow() {
  const music = usePlayer((s) => s.playing);
  const f = useFocus();
  const now = useClock((c) => c.now);
  const title = useStore((s) => workLabel(s, f.taskId, f.itemId));
  const left = timeLeft(f, now);
  const total = f.mode === 'break' ? f.breakMin * MIN : focusDuration(f.kind);
  const onBreak = f.mode === 'break';
  const label = onBreak ? (left > 0 ? 'Break' : 'Break is over. Ready when you are') : f.mode === 'started' ? 'Nice, you started!' : f.mode === 'paused' ? 'Paused' : (title ?? 'Just focusing');
  const canPause = f.mode === 'running' || f.mode === 'paused';

  return (
    <View style={styles.box}>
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
      <Pressable
        onPress={() => usePlayer.getState().toggle()}
        accessibilityRole="button"
        accessibilityLabel={music ? 'Pause the sound' : 'Play the sound'}
        style={[styles.button, styles.music, music && styles.musicOn]}
      >
        <Music size={18} color={music ? colors.bg : colors.textSoft} strokeWidth={2.4} />
      </Pressable>
      <View style={[styles.progress, { width: `${Math.max(0, Math.min(1, 1 - left / total)) * 100}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    paddingRight: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.yellow,
    backgroundColor: colors.bg,
    overflow: 'hidden',
    userSelect: 'none',
  },
  info: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  time: { fontFamily: font[800], fontSize: 20, color: colors.text, fontVariant: ['tabular-nums'] },
  label: { flex: 1, fontFamily: font[700], fontSize: 14, color: colors.textSoft },
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  music: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: colors.line, marginLeft: 4 },
  musicOn: { backgroundColor: colors.yellow, borderColor: colors.yellow },
  progress: { position: 'absolute', left: 0, bottom: 0, height: 3, backgroundColor: colors.yellow },
});
