// Mochi showing a stretch, mostly from the side (floor, bed, chair), or from the front for head
// tilts. Joints come from src/lib/stretchFigure.ts. Every change of step glides from the pose on
// screen to the new one (or fades, when the bed appears, Mochi turns around or the view changes),
// so nothing ever snaps. About 30 frames a second, only while shown.
import { memo, useEffect, useRef, useState } from 'react';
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
  /** Go round these poses in a loop, `ms` each (shoulder rolls). */
  cycle?: F.Pose[];
  /** Seen from the front instead (head tilts). `a` is then only used to know where Mochi sits. */
  front?: F.FrontPose;
  /** Knees falling towards you (near) or away from you (far), or shoulders rolling back or forward. */
  arrow?: 'near' | 'far' | 'rollBack' | 'rollForward';
};

const ORANGE = colors.catOrange;
const CREAM = '#FFF1DC';
const FAR = '#C97A35';
const FAR_PAW = '#E8D5BC';
const CHAIR = '#7A5A3A';
const CHAIR_BACK = '#654A30';
const FRAME_MS = 33;

const ease = (t: number) => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, t))) / 2;

/** The pose of a move `t` ms after it started: hold and breathe, or go a → b → a with short rests. */
function poseAt(m: SideMove, t: number): F.Pose {
  if (t <= 0) return m.cycle ? m.cycle[0] : m.a;
  if (m.cycle) {
    const ms = m.ms ?? 1000;
    const u = t / ms;
    const i = Math.floor(u) % m.cycle.length;
    return F.mix(m.cycle[i], m.cycle[(i + 1) % m.cycle.length], ease(u - Math.floor(u)));
  }
  if (m.b) {
    const ms = m.ms ?? 3500;
    const u = (t % (ms * 2)) / ms;
    const half = u < 1 ? u : 2 - u;
    return F.mix(m.a, m.b, ease((half - 0.15) / 0.7));
  }
  return F.breathe(m.a, Math.sin((2 * Math.PI * t) / 4500));
}

const frontAt = (p: F.FrontPose, t: number): F.FrontPose => ({ ...p, tilt: p.tilt + Math.sin((2 * Math.PI * t) / 4500) * 2 });

type Shown = { pose: F.Pose; front?: F.FrontPose };
/** Big changes (onto the bed, turning around, front or side) fade out and in instead of moving. */
const needsFade = (a: Shown, b: SideMove) =>
  !!a.front !== !!b.front ||
  Math.abs(a.pose.bed - b.a.bed) > 0.5 ||
  Math.abs(a.pose.chair - b.a.chair) > 0.5 ||
  Math.abs(a.pose.flip - b.a.flip) > 0.5;

type Change = { move: SideMove; from: Shown; start: number; dur: number; fade: boolean };
type Frame = { view: Shown; opacity: number; now: number };

/** What to draw at time `now` (ms of running animation). */
function frameAt(move: SideMove, c: Change, now: number, reduceMotion: boolean): Frame {
  if (reduceMotion) return { view: { pose: move.b ?? move.cycle?.[1] ?? move.a, front: move.front }, opacity: 1, now };
  const k = (now - c.start) / c.dur;
  const t = now - c.start - c.dur;
  const target: Shown = { pose: poseAt(move, t), front: move.front && frontAt(move.front, Math.max(0, t)) };
  if (k >= 1) return { view: target, opacity: 1, now };
  if (c.fade) return { view: k < 0.5 ? c.from : target, opacity: Math.abs(1 - 2 * ease(k)), now };
  const front = c.from.front && target.front && F.mixFront(c.from.front, target.front, ease(k));
  return { view: { pose: F.mix(c.from.pose, target.pose, ease(k)), front }, opacity: 1, now };
}

export const SideStretch = memo(function SideStretch({ move, paused }: { move: SideMove; paused: boolean }) {
  const reduceMotion = useReducedMotion();
  const [frame, setFrame] = useState<Frame>(() => ({ view: { pose: move.a, front: move.front }, opacity: 1, now: 0 }));
  // Animation bookkeeping, only touched inside effects and the frame loop.
  const clock = useRef({ now: 0, last: -1e9 });
  const shown = useRef<Shown | null>(null);
  const change = useRef<Change | null>(null);

  // A new step: glide from what is on screen now.
  useEffect(() => {
    const from = shown.current ?? { pose: move.a, front: move.front };
    const fade = needsFade(from, move);
    const p = from.pose;
    const far = Math.hypot(p.hip[0] - move.a.hip[0], p.hip[1] - move.a.hip[1]) + Math.abs(p.ta - move.a.ta);
    change.current = { move, from, start: clock.current.now, dur: fade ? 1400 : far > 60 ? 1800 : 1200, fade };
    clock.current.last = -1e9; // draw the next frame even when paused
  }, [move]);

  useEffect(() => {
    const still = paused || reduceMotion;
    let id = 0;
    let prev = performance.now();
    const tick = (t: number) => {
      if (!still) clock.current.now += Math.min(100, t - prev);
      prev = t;
      const c = change.current;
      if (c && clock.current.now - clock.current.last >= FRAME_MS) {
        clock.current.last = clock.current.now;
        const next = frameAt(c.move, c, clock.current.now, reduceMotion);
        shown.current = next.view;
        setFrame(next);
      }
      if (!still) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [paused, reduceMotion, move]);

  const { view, opacity, now } = frame;
  const pose = view.pose;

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
        {view.front ? (
          <FrontScene p={view.front} />
        ) : (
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
          {f.chair > 0.01 && (
            <G opacity={f.chair}>
              <Rect x={44} y={78} width={9} height={70} rx={4} fill={CHAIR_BACK} />
              <Rect x={56} y={147} width={6} height={25} fill={CHAIR_BACK} />
              <Rect x={106} y={147} width={6} height={25} fill={CHAIR} />
              <Rect x={46} y={140} width={70} height={8} rx={4} fill={CHAIR} />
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
          {f.chair > 0.5 && <Circle cx={f.arm[0]} cy={f.arm[1]} r={11} fill={ORANGE} stroke={FAR} strokeWidth={2} />}
          {limb(f.nearArm, ORANGE, CREAM)}

          {move.glow && (
            <Ellipse cx={move.glow.x} cy={move.glow.y} rx={move.glow.rx} ry={move.glow.ry} fill={colors.green} opacity={glowOpacity} />
          )}
          {(move.arrow === 'rollBack' || move.arrow === 'rollForward') && (
            <G opacity={0.9}>
              <Circle cx={f.shoulder[0]} cy={f.shoulder[1] - 4} r={20} stroke={colors.green} strokeWidth={3} strokeDasharray="5 5" fill="none" />
              <Polygon
                points={(move.arrow === 'rollBack' ? [-7, 0, 3, -6, 3, 6] : [7, 0, -3, -6, -3, 6])
                  .map((v, i) => v + (i % 2 ? f.shoulder[1] - 24 : f.shoulder[0]))
                  .join(',')}
                fill={colors.green}
              />
            </G>
          )}
          {(move.arrow === 'near' || move.arrow === 'far') && (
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
        )}
      </G>
    </Svg>
  );
});

/** Sitting on a chair, facing you: for head tilts. */
function FrontScene({ p }: { p: F.FrontPose }) {
  const f = F.solveFront(p);
  const arm = (l: F.Limb) => (
    <G>
      <Path
        d={`M${l.root[0]} ${l.root[1]} L${l.mid[0]} ${l.mid[1]} L${l.end[0]} ${l.end[1]}`}
        stroke={ORANGE}
        strokeWidth={12}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Circle cx={l.end[0]} cy={l.end[1]} r={6} fill={CREAM} />
    </G>
  );
  return (
    <G transform="translate(100 100) scale(1.2) translate(-100 -106)">
      <Ellipse cx={100} cy={F.GROUND + 5} rx={130} ry={7} fill={colors.line} />
      <Rect x={70} y={68} width={60} height={70} rx={8} fill={CHAIR_BACK} />
      <Rect x={66} y={144} width={6} height={28} fill={CHAIR} />
      <Rect x={128} y={144} width={6} height={28} fill={CHAIR} />
      <Rect x={62} y={134} width={76} height={10} rx={4} fill={CHAIR} />
      <Path d="M88 138 L88 164 M112 138 L112 164" stroke={ORANGE} strokeWidth={12} strokeLinecap="round" />
      <Ellipse cx={88} cy={167} rx={8} ry={5} fill={CREAM} />
      <Ellipse cx={112} cy={167} rx={8} ry={5} fill={CREAM} />
      <Circle cx={88} cy={135} r={12} fill={ORANGE} />
      <Circle cx={112} cy={135} r={12} fill={ORANGE} />
      <Rect x={76} y={74} width={48} height={64} rx={22} fill={ORANGE} />
      <Ellipse cx={100} cy={112} rx={15} ry={20} fill={CREAM} />
      <Circle cx={f.ls[0]} cy={f.ls[1]} r={9} fill={ORANGE} />
      <Circle cx={f.rs[0]} cy={f.rs[1]} r={9} fill={ORANGE} />
      {arm(f.la)}
      {arm(f.ra)}
      <G transform={`translate(${f.neck[0]} ${f.neck[1]}) rotate(${f.tilt}) translate(0 -24)`}>
        <Polygon points="-20,-8 -15,-31 -3,-19" fill={ORANGE} />
        <Polygon points="20,-8 15,-31 3,-19" fill={ORANGE} />
        <Polygon points="-15,-12 -13,-25 -7,-18" fill="#F7C89B" />
        <Polygon points="15,-12 13,-25 7,-18" fill="#F7C89B" />
        <Circle r={22} fill={ORANGE} />
        <Ellipse cx={0} cy={8} rx={11} ry={8} fill={CREAM} />
        <Circle cx={-8} cy={-3} r={2.6} fill="#2B1B12" />
        <Circle cx={8} cy={-3} r={2.6} fill="#2B1B12" />
        <Circle cx={0} cy={4} r={2.4} fill="#E07A7A" />
      </G>
    </G>
  );
}
