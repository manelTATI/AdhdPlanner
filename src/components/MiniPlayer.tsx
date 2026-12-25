// The bottom bar on every tab, right above the tab bar: the lofi mini player, or the Focus timer while it runs.
// One bar for both, so it never covers more than one row of the screen.
// A spinning record, the track name with tiny equaliser bars (tap them to see all sounds), "next" and play/pause,
// and a thin yellow line along the bottom that shows how far the track has played.
import { Pause, Play, SkipForward } from '@/components/icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeInsets } from '@/lib/safeArea';
import Svg, { Circle } from 'react-native-svg';

import { SoundList } from '@/components/SoundList';
import { tabBarHeight } from '@/components/TabBar';
import { TimerRow, useTimerWidgetOn } from '@/components/TimerWidget';
import { usePlayer } from '@/data/player';
import { KIND_LABEL, trackById } from '@/data/tracks';
import { colors, font } from '@/theme';

/** Height of the bar above the tab bar. (Tab screens already end above the tab bar itself.) */
export const DOCK_HEIGHT = 66;
/** Bottom padding for scroll screens in the tabs, so the last item always scrolls above the bar. */
export const TAB_SCROLL_BOTTOM = DOCK_HEIGHT + 24;

export function MiniPlayer() {
  const insets = useSafeInsets();
  const playing = usePlayer((s) => s.playing);
  const progress = usePlayer((s) => s.progress);
  const failed = usePlayer((s) => s.error != null);
  const track = usePlayer((s) => trackById(s.trackId));
  const { toggle, next } = usePlayer.getState();
  const [listOpen, setListOpen] = useState(false);
  const timerOn = useTimerWidgetOn();

  if (timerOn) {
    return (
      <View style={[styles.wrap, { bottom: tabBarHeight(insets.bottom) }]}>
        <TimerRow />
      </View>
    );
  }

  return (
    <View style={[styles.wrap, { bottom: tabBarHeight(insets.bottom) }]}>
      <View style={styles.player}>
        <Pressable
          onPress={() => setListOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`${track.title}${playing ? ', playing' : ''}. Tap to see all sounds`}
          style={styles.info}
        >
          <Record playing={playing} />
          <View style={styles.texts}>
            <Text style={styles.title} numberOfLines={1}>
              {track.title}
            </Text>
            <View style={styles.subRow}>
              <Equaliser playing={playing} />
              <Text style={styles.sub} numberOfLines={1}>
                {KIND_LABEL[track.kind]} · {playing ? 'playing' : failed ? "couldn't play" : 'tap to choose'}
              </Text>
            </View>
          </View>
        </Pressable>
        <Pressable
          onPress={next}
          accessibilityRole="button"
          accessibilityLabel="Next sound"
          style={({ pressed }) => [styles.next, pressed && styles.pressed]}
        >
          <SkipForward size={22} color="#FFFFFF" strokeWidth={2.2} />
        </Pressable>
        <Pressable
          onPress={toggle}
          accessibilityRole="button"
          accessibilityLabel={playing ? 'Pause' : 'Play'}
          style={({ pressed }) => [styles.playButton, pressed && { opacity: 0.85 }]}
        >
          {playing ? (
            <Pause size={20} color={colors.bg} fill={colors.bg} strokeWidth={2.2} />
          ) : (
            <Play size={20} color={colors.bg} fill={colors.bg} strokeWidth={2.2} style={{ marginLeft: 2 }} />
          )}
        </Pressable>
        <View style={[styles.progress, { width: `${progress * 100}%` }]} />
      </View>
      <SoundList visible={listOpen} onClose={() => setListOpen(false)} />
    </View>
  );
}

/** A small vinyl record that turns once every 4 s while playing. */
function Record({ playing }: { playing: boolean }) {
  const reduceMotion = useReducedMotion();
  const angle = useSharedValue(0);

  useEffect(() => {
    if (playing && !reduceMotion) {
      const from = angle.get() % 360;
      angle.set(from);
      angle.set(withRepeat(withTiming(from + 360, { duration: 4000, easing: Easing.linear }), -1, false));
    } else {
      cancelAnimation(angle); // stays where it stopped
    }
  }, [playing, reduceMotion, angle]);

  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.get()}deg` }] }));

  return (
    <Animated.View style={[styles.record, spin]}>
      <Svg width={42} height={42} viewBox="0 0 42 42">
        <Circle cx={21} cy={21} r={20} fill={colors.bgDeep} />
        <Circle cx={21} cy={21} r={14} fill="none" stroke={colors.line} strokeWidth={1.5} />
        <Circle cx={21} cy={21} r={8} fill={colors.yellow} />
        {/* a little mark on the label so you can see it turn */}
        <Circle cx={21} cy={16} r={1.4} fill={colors.catOrange} />
        <Circle cx={21} cy={21} r={2} fill={colors.bgDeep} />
      </Svg>
    </Animated.View>
  );
}

const BAR_SPEEDS = [380, 470, 320];
const BAR_STILL = [10, 14, 7]; // with Reduce motion: a still picture of "playing"

function Equaliser({ playing }: { playing: boolean }) {
  return (
    <View style={styles.bars} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {BAR_SPEEDS.map((speed, i) => (
        <Bar key={i} playing={playing} speed={speed} still={BAR_STILL[i]} />
      ))}
    </View>
  );
}

function Bar({ playing, speed, still }: { playing: boolean; speed: number; still: number }) {
  const reduceMotion = useReducedMotion();
  const h = useSharedValue(4);

  useEffect(() => {
    if (!playing) h.set(withTiming(4, { duration: 200 }));
    else if (reduceMotion) h.set(still);
    else
      h.set(
        withRepeat(
          withSequence(
            withTiming(14, { duration: speed, easing: Easing.inOut(Easing.quad) }),
            withTiming(4, { duration: speed, easing: Easing.inOut(Easing.quad) }),
          ),
          -1,
          false,
        ),
      );
  }, [playing, reduceMotion, speed, still, h]);

  const style = useAnimatedStyle(() => ({ height: h.get() }));
  return <Animated.View style={[styles.bar, style]} />;
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: DOCK_HEIGHT,
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 6,
    // Solid, so nothing shows through behind the buttons.
    backgroundColor: colors.bgDeep,
    borderTopWidth: 1,
    borderTopColor: colors.cardStrong,
  },
  player: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 3,
    paddingRight: 6,
    paddingLeft: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: 'rgba(30,74,55,1)',
    overflow: 'hidden',
    userSelect: 'none',
  },
  info: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  record: { width: 42, height: 42 },
  texts: { flex: 1, gap: 2 },
  title: { fontFamily: font[800], fontSize: 14, color: colors.text },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sub: { flexShrink: 1, fontFamily: font[700], fontSize: 12, color: colors.textSoft },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 14 },
  bar: { width: 3, borderRadius: 1.5, backgroundColor: colors.yellow },
  next: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  pressed: { backgroundColor: 'rgba(123,211,137,0.1)' },
  playButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progress: { position: 'absolute', left: 0, bottom: 0, height: 3, backgroundColor: colors.yellow },
});
