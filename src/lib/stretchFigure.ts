// Mochi seen from the side, with real joints: hips, knees, shoulders, elbows and a back that bends.
// A pose says where the hips are, which way the body points, and where hands and feet should go.
// Knees and elbows are worked out from that (two-bone IK), so they always bend the natural way
// and the limbs keep their length. Any two poses can be mixed, which makes every change smooth.
// Pure math, no React: the screen draws what `solve` returns. Facing right; y goes down.

export type Pt = [number, number];

export type Pose = {
  hip: Pt;
  /** Direction from hips to shoulders, in degrees (0 = right, -90 = up, -180 = lying, head left). */
  ta: number;
  /** Back shape: + rounds the back out (cat, or pressed into the floor when lying), - arches it. */
  curve: number;
  /** Direction from shoulders to the middle of the head. */
  neck: number;
  /** Which way the face looks. */
  face: number;
  /** Feet and hands, near side (n) and far side (f). */
  nf: Pt;
  ff: Pt;
  nh: Pt;
  fh: Pt;
  /** Knees fall to the side: 1 = towards you, -1 = away from you. */
  roll: number;
  /** 1 = lying on a bed instead of the floor. */
  bed: number;
  /** 1 = turned around, to show the other side. */
  flip: number;
  /** 1 = sitting on a chair. */
  chair: number;
  /** Shoulders moved from their rest place (shoulder rolls). */
  sh: Pt;
  /** Camera: the point to center on, and how close. */
  cx: number;
  cy: number;
  zoom: number;
};

export const GROUND = 172;
export const BED_TOP = 120;
export const BED_EDGE = 136;
const TORSO = 58;
const THIGH = 34;
const SHIN = 30;
const UPPER_ARM = 21;
const FOREARM = 21;
const NECK = 24;

const rad = (d: number) => (d * Math.PI) / 180;
const dir = (d: number): Pt => [Math.cos(rad(d)), Math.sin(rad(d))];
const add = (a: Pt, b: Pt, k = 1): Pt => [a[0] + b[0] * k, a[1] + b[1] * k];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpPt = (a: Pt, b: Pt, t: number): Pt => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

/** Two bones from `root` towards `target`. bend -1 = knee (bends forward), +1 = elbow (bends back). */
export function ik(root: Pt, target: Pt, l1: number, l2: number, bend: 1 | -1): { mid: Pt; end: Pt } {
  const dx = target[0] - root[0];
  const dy = target[1] - root[1];
  const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01);
  const a = Math.atan2(dy, dx);
  const cos = Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const m = a + bend * Math.acos(cos);
  const mid: Pt = [root[0] + l1 * Math.cos(m), root[1] + l1 * Math.sin(m)];
  const end: Pt = [root[0] + d * Math.cos(a), root[1] + d * Math.sin(a)];
  return { mid, end };
}

export function mix(a: Pose, b: Pose, t: number): Pose {
  return {
    hip: lerpPt(a.hip, b.hip, t),
    ta: lerp(a.ta, b.ta, t),
    curve: lerp(a.curve, b.curve, t),
    neck: lerp(a.neck, b.neck, t),
    face: lerp(a.face, b.face, t),
    nf: lerpPt(a.nf, b.nf, t),
    ff: lerpPt(a.ff, b.ff, t),
    nh: lerpPt(a.nh, b.nh, t),
    fh: lerpPt(a.fh, b.fh, t),
    roll: lerp(a.roll, b.roll, t),
    bed: lerp(a.bed, b.bed, t),
    flip: lerp(a.flip, b.flip, t),
    chair: lerp(a.chair, b.chair, t),
    sh: lerpPt(a.sh, b.sh, t),
    cx: lerp(a.cx, b.cx, t),
    cy: lerp(a.cy, b.cy, t),
    zoom: lerp(a.zoom, b.zoom, t),
  };
}

export type Limb = { root: Pt; mid: Pt; end: Pt };
export type Figure = {
  hip: Pt;
  shoulder: Pt;
  /** Control point of the back curve (quadratic). */
  back: Pt;
  /** Which side of the back is the belly (unit vector). */
  bellySide: Pt;
  head: Pt;
  face: number;
  tail: { c: Pt; end: Pt };
  nearLeg: Limb;
  farLeg: Limb;
  nearArm: Limb;
  farArm: Limb;
  legsBehind: boolean;
  bed: number;
  flip: number;
  chair: number;
  /** The shoulder joint, which can move (shoulder rolls). */
  arm: Pt;
  cx: number;
  cy: number;
  zoom: number;
};

function leg(hip: Pt, foot: Pt, roll: number): Limb {
  const { mid, end } = ik(hip, foot, THIGH, SHIN, -1);
  if (roll === 0) return { root: hip, mid, end };
  // Knees falling to one side: seen from the side they come down towards the floor.
  const fx = end[0] - hip[0];
  const fy = end[1] - hip[1];
  const len = Math.hypot(fx, fy) || 1;
  const k = ((mid[0] - hip[0]) * fx + (mid[1] - hip[1]) * fy) / (len * len);
  const base: Pt = [hip[0] + fx * k, hip[1] + fy * k];
  const r = Math.abs(roll);
  const knee: Pt = [lerp(mid[0], base[0], 0.92 * r) + (roll > 0 ? 4 : -2) * r, lerp(mid[1], base[1], 0.92 * r) + (roll > 0 ? 12 : -6) * r];
  return { root: hip, mid: knee, end };
}

export function solve(p: Pose): Figure {
  const d = dir(p.ta);
  const shoulder = add(p.hip, d, TORSO);
  const up: Pt = [d[1], -d[0]]; // the back side
  const midPt = lerpPt(p.hip, shoulder, 0.5);
  const back = add(midPt, up, p.curve * 2);
  const armRoot = add(shoulder, p.sh);
  const head = add(add(shoulder, p.sh, 0.3), dir(p.neck), NECK);
  const tailEnd = add(add(p.hip, d, -20), [0, -14]);
  const floor = (p.bed > 0.5 ? BED_TOP : GROUND) - 4;
  tailEnd[1] = Math.min(tailEnd[1], floor);
  const tailC = add(p.hip, d, -24);
  tailC[1] = Math.min(tailC[1], floor);
  const arm = (hand: Pt): Limb => {
    const { mid, end } = ik(armRoot, hand, UPPER_ARM, FOREARM, 1);
    return { root: armRoot, mid, end };
  };
  return {
    hip: p.hip,
    shoulder,
    back,
    bellySide: [-up[0], -up[1]],
    head,
    face: p.face,
    tail: { c: tailC, end: tailEnd },
    nearLeg: leg(p.hip, p.nf, p.roll),
    farLeg: leg(add(p.hip, [3, -2]), p.ff, p.roll),
    nearArm: arm(p.nh),
    farArm: arm(p.fh),
    legsBehind: p.roll < -0.3,
    bed: p.bed,
    flip: p.flip,
    chair: p.chair,
    arm: armRoot,
    cx: p.cx,
    cy: p.cy,
    zoom: p.zoom,
  };
}

// ---------- The poses ----------

const base: Pose = {
  hip: [62, 132],
  ta: -90,
  curve: 0,
  neck: -80,
  face: 0,
  nf: [32, 166],
  ff: [35, 166],
  nh: [64, 118],
  fh: [60, 118],
  roll: 0,
  bed: 0,
  flip: 0,
  chair: 0,
  sh: [0, 0],
  cx: 70,
  cy: 108,
  zoom: 1.15,
};
const pose = (p: Partial<Pose>): Pose => ({ ...base, ...p });

/** Kneeling tall, hips above the knees. */
export const KNEEL = pose({});
/** Sitting back on the heels, back tall, hands on the thighs. */
export const SIT = pose({ cy: 112, hip: [38, 146], ta: -86, neck: -82, nh: [62, 138], fh: [58, 138] });
/** Child's pose, arms resting back by the feet. */
export const CHILD_BACK = pose({ cx: 90, cy: 145, zoom: 1.45, hip: [38, 146], ta: 7, curve: 10, neck: -8, face: 75, nh: [42, 165], fh: [45, 165] });
/** Child's pose, arms long in front on the floor. */
export const CHILD = pose({ ...CHILD_BACK, nh: [136, 166], fh: [133, 166] });
export const CHILD_DEEP = pose({ ...CHILD, curve: 15, hip: [37, 145] });
/** Hands and knees: hands under the shoulders, knees under the hips. */
export const TABLE = pose({ cx: 98, cy: 128, zoom: 1.35, hip: [62, 132], ta: -8, neck: -25, nh: [120, 166], fh: [117, 166] });
export const CAT = pose({ ...TABLE, curve: 13, neck: 45, face: 35 });
export const COW = pose({ ...TABLE, curve: -10, neck: -50, face: -30 });
/** On the back, knees bent, feet flat. */
export const LIE_KNEES = pose({
  cx: 99,
  cy: 140,
  zoom: 1.1,
  hip: [110, 155],
  ta: -180,
  curve: -3,
  neck: -172,
  face: -90,
  nf: [150, 166],
  ff: [153, 166],
  nh: [92, 167],
  fh: [95, 167],
});
/** On the back, legs long. */
export const LIE_FLAT = pose({ ...LIE_KNEES, nf: [182, 166], ff: [181, 166] });
/** Hugging the near knee to the chest, other leg long. */
export const HUG_NEAR = pose({ ...LIE_KNEES, ta: -176, curve: 1, neck: -175, face: -95, nf: [112, 121], ff: [182, 166], nh: [86, 131], fh: [88, 130] });
export const HUG_FAR = pose({ ...HUG_NEAR, nf: [182, 166], ff: [112, 121], nh: [88, 131], fh: [86, 131] });
export const ROLL_NEAR = pose({ ...LIE_KNEES, roll: 1 });
export const ROLL_FAR = pose({ ...LIE_KNEES, roll: -1 });
/** Pelvic tilt: small arch, then lower back pressed flat into the floor. */
export const TILT_ARCH = pose({ ...LIE_KNEES, curve: -9 });
export const TILT_FLAT = pose({ ...LIE_KNEES, curve: 2 });
/** At the edge of a bed: near leg hangs off, other knee hugged. */
export const HIP_FLEX = pose({
  cx: 92,
  cy: 112,
  zoom: 1.15,
  bed: 1,
  hip: [122, 105],
  ta: -180,
  curve: -1,
  neck: -168,
  face: -90,
  nf: [158, 150],
  ff: [128, 72],
  nh: [100, 82],
  fh: [102, 80],
});
export const HIP_FLEX_OTHER = pose({ ...HIP_FLEX, flip: 1 });

/** Sitting tall on a chair, feet flat, hands resting on the thighs. */
export const CHAIR_SIT = pose({
  chair: 1,
  cx: 86,
  cy: 98,
  zoom: 1.05,
  hip: [78, 125],
  ta: -90,
  neck: -84,
  nf: [110, 166],
  ff: [113, 166],
  nh: [100, 122],
  fh: [97, 122],
});
/** Shoulder positions around one roll (facing right, so "back" is to the left). */
const shoulderAt = (sh: Pt) => pose({ ...CHAIR_SIT, sh });
export const SHOULDER_UP = shoulderAt([0, -15]);
export const SHOULDER_BACK = shoulderAt([-12, -6]);
export const SHOULDER_DOWN = shoulderAt([0, 4]);
export const SHOULDER_FORWARD = shoulderAt([11, -6]);
/** Chin down towards the chest. */
export const CHIN_DOWN = pose({ ...CHAIR_SIT, neck: -40, face: 55 });

/** Gentle breathing on top of a held pose (`s` goes -1..1). */
export function breathe(p: Pose, s: number): Pose {
  const lying = p.ta < -150;
  return { ...p, curve: p.curve + s * (lying ? 0.8 : 1.6), neck: p.neck + s * 1.5 };
}

// ---------- Seen from the front (head tilts) ----------

export type FrontPose = {
  /** Head tilt in degrees: + = towards the right of the screen. */
  tilt: number;
  /** Shoulders moved up (-) or down (+). */
  left: number;
  right: number;
};
export const FRONT_TALL: FrontPose = { tilt: 0, left: 0, right: 0 };
// Like a mirror: your right ear goes to the right of the screen, the other shoulder stays low.
export const TILT_RIGHT: FrontPose = { tilt: 26, left: 3, right: 0 };
export const TILT_LEFT: FrontPose = { tilt: -26, left: 0, right: 3 };

export const mixFront = (a: FrontPose, b: FrontPose, t: number): FrontPose => ({
  tilt: lerp(a.tilt, b.tilt, t),
  left: lerp(a.left, b.left, t),
  right: lerp(a.right, b.right, t),
});

export type FrontFigure = { neck: Pt; tilt: number; ls: Pt; rs: Pt; la: Limb; ra: Limb };

/** Sitting on a chair, facing you. */
export function solveFront(p: FrontPose): FrontFigure {
  const ls: Pt = [79, 82 + p.left];
  const rs: Pt = [121, 82 + p.right];
  const l = ik(ls, [90, 128], UPPER_ARM, FOREARM, 1);
  const r = ik(rs, [110, 128], UPPER_ARM, FOREARM, -1);
  return { neck: [100, 76], tilt: p.tilt, ls, rs, la: { root: ls, ...l }, ra: { root: rs, ...r } };
}
