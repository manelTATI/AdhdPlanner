// Mochi shows the stretch, with real joints (see src/lib/stretchFigure.ts and SideStretch):
// from the side for floor, bed and chair moves, from the front for head tilts, so you can see
// exactly how to sit, lie, kneel and bend.
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { StretchMove } from '@/data/relax';
import * as F from '@/lib/stretchFigure';

import { SideStretch, type SideMove } from './SideStretch';

export const GUIDE_SIZE = 200;

/** Body scan: a soft light on the part to notice. */
const scan = (x: number, y: number, rx: number, ry: number): SideMove => ({ a: F.LIE_FLAT, sleepy: true, glow: { x, y, rx, ry } });

const MOVES: Record<StretchMove, SideMove> = {
  // Neck and shoulders, sitting on a chair
  breathe: { a: F.CHAIR_SIT },
  rollBack: { a: F.CHAIR_SIT, cycle: [F.SHOULDER_UP, F.SHOULDER_BACK, F.SHOULDER_DOWN, F.SHOULDER_FORWARD], ms: 900, arrow: 'rollBack' },
  roll: { a: F.CHAIR_SIT, cycle: [F.SHOULDER_UP, F.SHOULDER_FORWARD, F.SHOULDER_DOWN, F.SHOULDER_BACK], ms: 900, arrow: 'rollForward' },
  // Seen from the front, like a mirror: your right is on the right of the screen.
  tiltRight: { a: F.CHAIR_SIT, front: F.TILT_RIGHT },
  tiltLeft: { a: F.CHAIR_SIT, front: F.TILT_LEFT },
  nod: { a: F.CHAIR_SIT, b: F.CHIN_DOWN, ms: 3500 },
  // Floor and bed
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

export const StretchGuide = memo(function StretchGuide({ move, paused }: { move: StretchMove; paused: boolean }) {
  return (
    <View style={styles.stage} pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants">
      <SideStretch move={MOVES[move]} paused={paused} />
    </View>
  );
});

const styles = StyleSheet.create({
  stage: { width: GUIDE_SIZE, height: GUIDE_SIZE },
});
