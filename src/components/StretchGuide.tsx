// Mochi shows the stretch. Sitting moves (neck and shoulders) are seen from the front, with plain
// CSS-style animations (Reanimated runs them natively). Floor and bed stretches are seen from the
// side with real joints (SideStretch), so you can see exactly how to lie, kneel and bend.
import { memo } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import Svg, { Ellipse } from 'react-native-svg';

import type { StretchMove } from '@/data/relax';
import * as F from '@/lib/stretchFigure';
import { colors } from '@/theme';

import { MochiAvatar } from './MochiAvatar';
import { SideStretch, type SideMove } from './SideStretch';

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

const breathing = { head: go(REST, at(0, -5)), body: go(REST, at(0, 0, 0, 1.06)), left: go(REST, at(-2, -3)), right: go(REST, at(2, -3)) };
const circle = (s: 1 | -1): Frames => ({ '0%': REST, '25%': at(s * -6, -8), '50%': at(0, -16), '75%': at(s * 6, -8), '100%': REST });

type FrontMove = 'breathe' | 'roll' | 'rollBack' | 'tiltRight' | 'tiltLeft' | 'nod';
const MOVES: Record<FrontMove, Moves> = {
  breathe: { ...breathing, ms: 3500 },
  roll: { head: still(REST), body: go(REST, at(0, 0, 0, 1.05)), left: circle(1), right: circle(-1), ms: 4000, loop: 'circle' },
  rollBack: { head: still(REST), body: go(REST, at(0, 0, 0, 1.05)), left: circle(1), right: circle(-1), ms: 4000, loop: 'circleBack' },
  // Like a mirror: your right is on the right of the screen.
  tiltRight: { ...breathing, head: go(REST, at(12, 2, 22)), ms: 4000 },
  tiltLeft: { ...breathing, head: go(REST, at(-12, 2, -22)), ms: 4000 },
  nod: { ...breathing, head: go(REST, at(0, 16, 0, 0.92)), ms: 4000 },
};

/** Body scan: a soft light on the part to notice. */
const scan = (x: number, y: number, rx: number, ry: number): SideMove => ({ a: F.LIE_FLAT, sleepy: true, glow: { x, y, rx, ry } });

const SIDE: Record<Exclude<StretchMove, FrontMove>, SideMove> = {
  kneel: { a: F.KNEEL },
  sitBack: { a: F.SIT },
  fold: { a: F.CHILD_BACK },
  reach: { a: F.CHILD },
  foldBreathe: { a: F.CHILD, b: F.CHILD_DEEP, ms: 4000 },
  rise: { a: F.SIT },
  restAll: scan(100, 152, 98, 28),
  restLegs: scan(150, 158, 38, 14),
  restBelly: scan(92, 146, 24, 13),
  restArms: scan(72, 164, 28, 9),
  restFace: scan(30, 150, 25, 23),
  lieKnees: { a: F.LIE_KNEES },
  hugNear: { a: F.HUG_NEAR },
  hugFar: { a: F.HUG_FAR },
  table: { a: F.TABLE },
  catCow: { a: F.CAT, b: F.COW, ms: 3500 },
  rollNear: { a: F.ROLL_NEAR, arrow: 'near' },
  rollFar: { a: F.ROLL_FAR, arrow: 'far' },
  pelvicTilt: { a: F.TILT_ARCH, b: F.TILT_FLAT, ms: 3000, glow: { x: 98, y: 165, rx: 20, ry: 8 } },
  hipFlex: { a: F.HIP_FLEX },
  hipFlexOther: { a: F.HIP_FLEX_OTHER },
};

const isFront = (m: StretchMove): m is FrontMove => m in MOVES;

export const StretchGuide = memo(function StretchGuide({ move, paused }: { move: StretchMove; paused: boolean }) {
  return (
    <View style={styles.stage} pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants">
      {isFront(move) ? <FrontGuide move={move} paused={paused} /> : <SideStretch move={SIDE[move]} paused={paused} />}
    </View>
  );
});

function FrontGuide({ move, paused }: { move: FrontMove; paused: boolean }) {
  const reduceMotion = useReducedMotion();
  const m = MOVES[move];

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
    <>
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
        <MochiAvatar size={104} circle={104} style={styles.clear} />
      </Animated.View>
    </>
  );
}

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
});
