// Mochi shows the stretch: a small cat whose head, arms and body move like the step says.
// Plain CSS-style animations (Reanimated runs them natively), so they stay smooth while the timer counts.
import { memo } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import Svg, { Ellipse } from 'react-native-svg';

import type { StretchMove } from '@/data/relax';
import { colors } from '@/theme';

import { MochiAvatar } from './MochiAvatar';

export const GUIDE_SIZE = 200;

type Pose = { transform: NonNullable<ViewStyle['transform']> };
/** Every pose has the same parts in the same order, so one pose can melt into the next. */
const at = (x = 0, y = 0, deg = 0, sy = 1): Pose => ({
  transform: [{ translateX: x }, { translateY: y }, { rotate: `${deg}deg` }, { scaleY: sy }],
});
const REST = at();

type Frames = Record<string, Pose>;
type Moves = { head: Frames; body: Frames; left: Frames; right: Frames; ms: number; loop?: 'circle' | 'circleBack' };

const still = (p: Pose): Frames => ({ from: p, to: p });
const go = (a: Pose, b: Pose): Frames => ({ '0%': a, '15%': a, '80%': b, '100%': b });

// Folded forward: head low, body round, arms out in front.
const LOW_HEAD = at(0, 58);
const LOW_BODY = at(0, 0, 0, 0.72);
const armOut = (side: 1 | -1, deg: number) => at(0, 30, side * deg);

const breathing = { head: go(REST, at(0, -5)), body: go(REST, at(0, 0, 0, 1.06)), left: go(REST, at(-2, -3)), right: go(REST, at(2, -3)) };
const fold = { head: go(REST, LOW_HEAD), body: go(REST, LOW_BODY), left: go(REST, armOut(1, 35)), right: go(REST, armOut(-1, 35)) };
const circle = (s: 1 | -1): Frames => ({ '0%': REST, '25%': at(s * -6, -8), '50%': at(0, -16), '75%': at(s * 6, -8), '100%': REST });

const MOVES: Record<StretchMove, Moves> = {
  breathe: { ...breathing, ms: 3500 },
  sitBack: { head: go(at(0, -14), REST), body: go(at(0, 0, 0, 1.14), REST), left: go(at(0, -10), REST), right: go(at(0, -10), REST), ms: 2500 },
  fold: { ...fold, ms: 4000 },
  reach: { head: still(LOW_HEAD), body: still(LOW_BODY), left: go(armOut(1, 35), armOut(1, 105)), right: go(armOut(-1, 35), armOut(-1, 105)), ms: 3500 },
  foldBreathe: {
    head: go(LOW_HEAD, at(0, 52)),
    body: go(LOW_BODY, at(0, 0, 0, 0.82)),
    left: still(armOut(1, 105)),
    right: still(armOut(-1, 105)),
    ms: 4000,
  },
  rise: { head: go(LOW_HEAD, REST), body: go(LOW_BODY, REST), left: go(armOut(1, 35), REST), right: go(armOut(-1, 35), REST), ms: 4000 },
  roll: { head: still(REST), body: go(REST, at(0, 0, 0, 1.05)), left: circle(1), right: circle(-1), ms: 4000, loop: 'circle' },
  rollBack: { head: still(REST), body: go(REST, at(0, 0, 0, 1.05)), left: circle(1), right: circle(-1), ms: 4000, loop: 'circleBack' },
  // Like a mirror: your right is on the right of the screen.
  tiltRight: { ...breathing, head: go(REST, at(12, 2, 22)), ms: 4000 },
  tiltLeft: { ...breathing, head: go(REST, at(-12, 2, -22)), ms: 4000 },
  nod: { ...breathing, head: go(REST, at(0, 16, 0, 0.92)), ms: 4000 },
  restLegs: { ...breathing, ms: 4500 },
  restBelly: { ...breathing, ms: 4500 },
  restArms: { ...breathing, ms: 4500 },
  restFace: { ...breathing, ms: 4500 },
  restAll: { ...breathing, ms: 4500 },
};

/** Body scan: a soft light on the part to notice. */
const GLOW: Partial<Record<StretchMove, ViewStyle>> = {
  restLegs: { left: 34, top: 158, width: 132, height: 42 },
  restBelly: { left: 64, top: 108, width: 72, height: 64 },
  restArms: { left: 26, top: 98, width: 148, height: 72 },
  restFace: { left: 48, top: 12, width: 104, height: 92 },
  restAll: { left: 14, top: 6, width: 172, height: 190 },
};

export const StretchGuide = memo(function StretchGuide({ move, paused }: { move: StretchMove; paused: boolean }) {
  const reduceMotion = useReducedMotion();
  const m = MOVES[move];
  const glow = GLOW[move];

  const play = (frames: Frames, round = false) =>
    reduceMotion
      ? (frames['80%'] ?? frames.to ?? REST) // Reduce motion: just show the pose
      : ({
          animationName: frames,
          animationDuration: m.ms,
          animationIterationCount: 'infinite',
          animationTimingFunction: round ? 'linear' : 'ease-in-out',
          animationDirection: round ? (m.loop === 'circleBack' ? 'reverse' : 'normal') : 'alternate',
          animationPlayState: paused ? 'paused' : 'running',
        } as const);

  return (
    <View style={styles.stage} pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants">
      <Svg width={GUIDE_SIZE} height={GUIDE_SIZE} style={StyleSheet.absoluteFill}>
        <Ellipse cx={100} cy={182} rx={84} ry={13} fill={colors.line} />
      </Svg>
      <Animated.View style={[styles.body, play(m.body)]}>
        <Svg width={92} height={92} viewBox="0 0 92 92">
          <Ellipse cx={46} cy={50} rx={41} ry={42} fill={colors.catOrange} />
          <Ellipse cx={46} cy={57} rx={24} ry={29} fill="#FFF1DC" />
        </Svg>
      </Animated.View>
      <View style={[styles.leg, { left: 42 }]} />
      <View style={[styles.leg, { right: 42 }]} />
      <Animated.View style={[styles.arm, { left: 48 }, play(m.left, !!m.loop)]}>
        <View style={styles.paw} />
      </Animated.View>
      <Animated.View style={[styles.arm, { right: 48 }, play(m.right, !!m.loop)]}>
        <View style={styles.paw} />
      </Animated.View>
      <Animated.View style={[styles.head, play(m.head)]}>
        <MochiAvatar size={104} circle={104} style={styles.clear} mood={glow ? 'sleepy' : 'normal'} />
      </Animated.View>
      {glow && <Animated.View key={move} style={[styles.glow, glow, play(GLOW_FRAMES as unknown as Frames)]} />}
    </View>
  );
});

const GLOW_FRAMES = { from: { opacity: 0.12 }, to: { opacity: 0.5 } };

const styles = StyleSheet.create({
  stage: { width: GUIDE_SIZE, height: GUIDE_SIZE },
  body: { position: 'absolute', left: 54, top: 90, width: 92, height: 92, transformOrigin: 'bottom' },
  leg: { position: 'absolute', top: 164, width: 50, height: 24, borderRadius: 14, backgroundColor: '#E5954A' },
  arm: {
    position: 'absolute',
    top: 102,
    width: 22,
    height: 62,
    borderRadius: 11,
    backgroundColor: '#E5954A',
    justifyContent: 'flex-end',
    transformOrigin: 'top',
  },
  paw: { height: 18, borderRadius: 9, margin: 2, backgroundColor: '#FFF1DC' },
  head: { position: 'absolute', left: 48, top: 6, width: 104, height: 104, transformOrigin: 'bottom' },
  clear: { backgroundColor: 'transparent' },
  glow: { position: 'absolute', borderRadius: 60, backgroundColor: colors.green, opacity: 0.3 },
});
