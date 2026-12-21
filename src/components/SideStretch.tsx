// Mochi from the side, showing a floor or bed stretch. Joints come from src/lib/stretchFigure.ts.
// Every change of step glides from the pose on screen to the new one (or fades, when the bed
// appears or Mochi turns around), so nothing ever snaps. About 30 frames a second, only while shown.
import { memo, useEffect, useReducer, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, Path, Polygon, Rect } from 'react-native-svg';

import * as F from '@/lib/stretchFigure';
import { colors } from '@/theme';

type Glow = { x: number; y: number; rx: number; ry: number };
export type SideMove = {
  /** The pose to hold, or the first of two poses to go between. */
  a: F.Pose;
  b?: F.Pose;
  /** Time from a to b, for moves that go between two poses. */
  ms?: number;
  glow?: Glow;
  sleepy?: boolean;
  /** Knees falling towards you (near) or away from you (far). */
  arrow?: 'near' | 'far';
};

const ORANGE = colors.catOrange;
const CREAM = '#FFF1DC';
const FAR = '#C97A35';
const FAR_PAW = '#E8D5BC';
const FRAME_MS = 33;

const ease = (t: number) => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, t))) / 2;

/** The pose of a move `t` ms after it started: hold and breathe, or go a → b → a with short rests. */
function poseAt(m: SideMove, t: number): F.Pose {
  if (t <= 0) return m.a;
  if (m.b) {
    const ms = m.ms ?? 3500;
    const u = (t % (ms * 2)) / ms;
    const half = u < 1 ? u : 2 - u;
    return F.mix(m.a, m.b, ease((half - 0.15) / 0.7));
  }
  return F.breathe(m.a, Math.sin((2 * Math.PI * t) / 4500));
}

/** Big changes (onto the bed, turning around) fade out and in instead of moving. */
const needsFade = (a: F.Pose, b: F.Pose) => Math.abs(a.bed - b.bed) > 0.5 || Math.abs(a.flip - b.flip) > 0.5;

type Clock = { now: number; last: number };

export const SideStretch = memo(function SideStretch({ move, paused }: { move: SideMove; paused: boolean }) {
  const reduceMotion = useReducedMotion();
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const clock = useRef<Clock>({ now: 0, last: 0 });
  const shown = useRef<F.Pose>(move.a);
  const change = useRef({ move, from: move.a, start: -1e9, dur: 1, fade: false });

  // A new step: glide from what is on screen now.
  if (change.current.move !== move) {
    const from = shown.current;
    const fade = needsFade(from, move.a);
    const far = Math.hypot(from.hip[0] - move.a.hip[0], from.hip[1] - move.a.hip[1]) + Math.abs(from.ta - move.a.ta);
    change.current = { move, from, start: clock.current.now, dur: fade ? 1400 : far > 60 ? 1800 : 1200, fade };
  }

  useEffect(() => {
    if (paused || reduceMotion) return;
    let id = 0;
    let prev = performance.now();
    const tick = (t: number) => {
      const dt = Math.min(100, t - prev);
      prev = t;
      clock.current.now += dt;
      if (clock.current.now - clock.current.last >= FRAME_MS) {
        clock.current.last = clock.current.now;
        redraw();
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [paused, reduceMotion]);

  const c = change.current;
  const now = clock.current.now;
  let pose: F.Pose;
  let opacity = 1;
  if (reduceMotion) {
    pose = move.b ?? move.a;
  } else {
    const k = (now - c.start) / c.dur;
    const target = poseAt(move, now - c.start - c.dur);
    if (k >= 1) pose = target;
    else if (c.fade) {
      pose = k < 0.5 ? c.from : target;
      opacity = Math.abs(1 - 2 * ease(k));
    } else pose = F.mix(c.from, target, ease(k));
  }
  shown.current = pose;

  const f = F.solve(pose);
  const glowOpacity = 0.18 + 0.22 * (0.5 + 0.5 * Math.sin(now / 700));
  const sx = f.flip > 0.5 ? -1 : 1;
  const o: F.Pt = [f.bellySide[0] * 7, f.bellySide[1] * 7];
  const off = (p: F.Pt): F.Pt => [p[0] + o[0], p[1] + o[1]];
  const q = (a: F.Pt, b: F.Pt, e: F.Pt) => `M${a[0]} ${a[1]} Q${b[0]} ${b[1]} ${e[0]} ${e[1]}`;

  const limb = (l: F.Limb, color: string, paw: string) => (
    <G>
      <Path
        d={`M${l.root[0]} ${l.root[1]} L${l.mid[0]} ${l.mid[1]} L${l.end[0]} ${l.end[1]}`}
        stroke={color}
        strokeWidth={12}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Circle cx={l.end[0]} cy={l.end[1]} r={6} fill={paw} />
    </G>
  );
  const nearLeg = limb(f.nearLeg, ORANGE, CREAM);
  const torso = (
    <G>
      <Path d={q(f.hip, f.tail.c, f.tail.end)} stroke={ORANGE} strokeWidth={7} strokeLinecap="round" fill="none" />
      <Path d={q(f.hip, f.back, f.shoulder)} stroke={ORANGE} strokeWidth={30} strokeLinecap="round" fill="none" />
      <Path d={q(off(f.hip), off(f.back), off(f.shoulder))} stroke={CREAM} strokeWidth={11} strokeLinecap="round" fill="none" opacity={0.9} />
    </G>
  );

  return (
    <Svg width={200} height={200} viewBox="0 0 200 200" style={StyleSheet.absoluteFill}>
      <Defs>
        <ClipPath id="mochiStretchClip">
          <Circle cx={100} cy={100} r={110} />
        </ClipPath>
      </Defs>
      <G clipPath="url(#mochiStretchClip)" opacity={opacity}>
        <G transform={`translate(100 100) scale(${f.zoom}) translate(${-f.cx} ${-f.cy}) translate(100 0) scale(${sx} 1) translate(-100 0)`}>
          {/* Floor, or a bed */}
          <Ellipse cx={100} cy={F.GROUND + 5} rx={130} ry={7} fill={colors.line} opacity={1 - f.bed} />
          {f.bed > 0.01 && (
            <G opacity={f.bed}>
              <Line x1={-100} x2={300} y1={F.GROUND} y2={F.GROUND} stroke={colors.line} strokeWidth={2} />
              <Rect x={14} y={140} width={6} height={32} fill={colors.line} />
              <Rect x={F.BED_EDGE - 16} y={140} width={6} height={32} fill={colors.line} />
              <Rect x={4} y={F.BED_TOP} width={F.BED_EDGE - 4} height={22} rx={8} fill="#4A6FA5" />
              <Rect x={4} y={F.BED_TOP} width={F.BED_EDGE - 4} height={6} rx={3} fill="#DCE6F2" />
            </G>
          )}

          {/* Far side first, near side on top */}
          {limb(f.farArm, FAR, FAR_PAW)}
          {limb(f.farLeg, FAR, FAR_PAW)}
          {f.legsBehind && nearLeg}
          {torso}
          {!f.legsBehind && nearLeg}
          <G transform={`translate(${f.head[0]} ${f.head[1]}) rotate(${f.face})`}>
            <Polygon points="4,-14 11,-31 17,-11" fill={FAR} />
            <Polygon points="-13,-11 -7,-31 4,-17" fill={ORANGE} />
            <Circle r={20} fill={ORANGE} />
            <Ellipse cx={11} cy={6} rx={9} ry={7} fill={CREAM} />
            {move.sleepy ? (
              <Path d="M3 -5 q4 3 8 0" stroke="#2B1B12" strokeWidth={2} strokeLinecap="round" fill="none" />
            ) : (
              <Circle cx={8} cy={-5} r={2.6} fill="#2B1B12" />
            )}
            <Circle cx={19} cy={3} r={2.2} fill="#E07A7A" />
          </G>
          {limb(f.nearArm, ORANGE, CREAM)}

          {move.glow && (
            <Ellipse cx={move.glow.x} cy={move.glow.y} rx={move.glow.rx} ry={move.glow.ry} fill={colors.green} opacity={glowOpacity} />
          )}
          {move.arrow && (
            <G opacity={0.9}>
              <Path
                d="M150 110 Q172 124 160 150"
                stroke={colors.green}
                strokeWidth={4}
                strokeLinecap="round"
                strokeDasharray={move.arrow === 'far' ? '6 6' : undefined}
                fill="none"
              />
              <Polygon points="152,146 166,146 159,158" fill={colors.green} />
            </G>
          )}
        </G>
      </G>
    </Svg>
  );
});
