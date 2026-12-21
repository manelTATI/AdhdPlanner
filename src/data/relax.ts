// Relax tab: breathing patterns and settings, gentle yoga routines, moods.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { MoodKind } from '@/data/store';

export type BreathPattern = 'calm' | 'sleepy';
export const PATTERNS: Record<BreathPattern, { label: string; inhale: number; hold: number; exhale: number }> = {
  calm: { label: '4-4-6 calm', inhale: 4, hold: 4, exhale: 6 },
  sleepy: { label: '4-7-8 sleepy', inhale: 4, hold: 7, exhale: 8 },
};
export const LENGTHS = [1, 2, 3, 5] as const;
export type BreathLength = (typeof LENGTHS)[number];

type RelaxSettings = {
  minutes: BreathLength;
  pattern: BreathPattern;
  set: (patch: Partial<Pick<RelaxSettings, 'minutes' | 'pattern'>>) => void;
};

export const useRelaxSettings = create<RelaxSettings>()(
  persist(
    (set) => ({ minutes: 2, pattern: 'calm', set: (patch) => set(patch) }),
    {
      name: 'adhd-planner/relax',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ minutes, pattern }) => ({ minutes, pattern }),
    },
  ),
);

export type BreathPhase = 'in' | 'hold' | 'out';
export const PHASE_LABEL: Record<BreathPhase, string> = { in: 'Breathe in', hold: 'Hold', out: 'Breathe out' };

/** Where we are in the breathing cycle after `elapsedMs`. */
export function breathAt(pattern: BreathPattern, elapsedMs: number): { phase: BreathPhase; secondsLeft: number } {
  const p = PATTERNS[pattern];
  const cycle = (p.inhale + p.hold + p.exhale) * 1000;
  const t = elapsedMs % cycle;
  if (t < p.inhale * 1000) return { phase: 'in', secondsLeft: Math.ceil((p.inhale * 1000 - t) / 1000) };
  if (t < (p.inhale + p.hold) * 1000) return { phase: 'hold', secondsLeft: Math.ceil(((p.inhale + p.hold) * 1000 - t) / 1000) };
  return { phase: 'out', secondsLeft: Math.ceil((cycle - t) / 1000) };
}

export const MOODS: { kind: MoodKind; emoji: string; label: string }[] = [
  { kind: 'stressed', emoji: '😫', label: 'Stressed' },
  { kind: 'okay', emoji: '😐', label: 'Okay' },
  { kind: 'better', emoji: '🙂', label: 'Better' },
  { kind: 'calm', emoji: '😌', label: 'Calm' },
];

/** How Mochi moves to show a step (see StretchGuide). */
export type StretchMove =
  // Sitting on a chair (head tilts are seen from the front)
  | 'breathe' | 'roll' | 'rollBack' | 'tiltRight' | 'tiltLeft' | 'nod'
  // Seen from the side (floor and bed)
  | 'kneel' | 'sitBack' | 'fold' | 'reach' | 'foldBreathe' | 'rise'
  | 'restLegs' | 'restBelly' | 'restArms' | 'restFace' | 'restAll'
  | 'lieKnees' | 'hugNear' | 'hugFar' | 'table' | 'catCow'
  | 'rollNear' | 'rollFar' | 'pelvicTilt' | 'hipFlex' | 'hipFlexOther';
export type YogaStep = { text: string; seconds: number; move: StretchMove };
export type Yoga = { id: string; emoji: string; name: string; line: string; steps: YogaStep[] };

/** Short, gentle routines. Every step can be skipped with Next. */
export const YOGA: Yoga[] = [
  {
    id: 'childs-pose',
    emoji: '🧘',
    name: "Child's pose",
    line: '2 min · calms a busy mind',
    steps: [
      { text: 'Kneel on the floor or your bed. Knees a little apart.', seconds: 15, move: 'kneel' },
      { text: 'Sit back gently on your heels.', seconds: 15, move: 'sitBack' },
      { text: 'Fold forward and rest your forehead down. Use a pillow if you like.', seconds: 20, move: 'fold' },
      { text: 'Stretch your arms forward, or rest them by your sides.', seconds: 25, move: 'reach' },
      { text: 'Breathe slowly into your back. Let your shoulders soften.', seconds: 30, move: 'foldBreathe' },
      { text: 'Slowly walk your hands back and sit up. Nice.', seconds: 15, move: 'rise' },
    ],
  },
  {
    id: 'back-hips',
    emoji: '🐈',
    name: 'Back and hips',
    line: '5 min · for a stiff back',
    steps: [
      { text: 'Lie on your back. Bend your knees, feet flat on the floor.', seconds: 10, move: 'lieKnees' },
      { text: 'Hug your right knee to your chest with both hands. Breathe.', seconds: 25, move: 'hugNear' },
      { text: 'Switch sides. Hug your left knee to your chest.', seconds: 25, move: 'hugFar' },
      { text: 'Come onto your hands and knees. Hands under shoulders, knees under hips.', seconds: 10, move: 'table' },
      { text: 'Cat-cow: slowly round your back up, then let it sink and look up. 5 to 10 times.', seconds: 40, move: 'catCow' },
      { text: "Child's pose: sit your hips back onto your heels, arms long in front.", seconds: 30, move: 'reach' },
      { text: 'Lie on your back again. Knees bent, feet flat.', seconds: 10, move: 'lieKnees' },
      { text: 'Let both knees roll gently to the right. Hold.', seconds: 10, move: 'rollNear' },
      { text: 'Now roll them to the left. Hold.', seconds: 10, move: 'rollFar' },
      { text: 'Pelvic tilts: press your lower back into the floor, hold, then let go. 5 to 10 times.', seconds: 45, move: 'pelvicTilt' },
      { text: 'Lie at the edge of your bed. Let one leg hang off, and hug the other knee to your chest.', seconds: 30, move: 'hipFlex' },
      { text: 'Turn around and switch legs.', seconds: 30, move: 'hipFlexOther' },
    ],
  },
  {
    id: 'neck-shoulders',
    emoji: '🙆',
    name: 'Neck and shoulder rolls',
    line: '3 min · after studying',
    steps: [
      { text: 'Sit tall, feet flat on the floor. Let your arms hang loose.', seconds: 20, move: 'breathe' },
      { text: 'Roll your shoulders up, back and down. Slow circles.', seconds: 40, move: 'rollBack' },
      { text: 'Now roll them the other way.', seconds: 40, move: 'roll' },
      { text: 'Tip your right ear gently towards your right shoulder. Breathe.', seconds: 30, move: 'tiltRight' },
      { text: 'Now your left ear towards your left shoulder.', seconds: 30, move: 'tiltLeft' },
      { text: 'Look down softly, chin towards your chest, then slowly lift your head.', seconds: 20, move: 'nod' },
    ],
  },
  {
    id: 'body-scan',
    emoji: '🌙',
    name: 'Body scan for sleep',
    line: '5 min · lying down',
    steps: [
      { text: 'Lie on your back. Arms by your sides. Close your eyes if you like.', seconds: 40, move: 'restAll' },
      { text: 'Notice your feet and legs. Let them feel heavy.', seconds: 50, move: 'restLegs' },
      { text: 'Notice your belly rising and falling. No need to change anything.', seconds: 50, move: 'restBelly' },
      { text: 'Let your hands, arms and shoulders go soft.', seconds: 50, move: 'restArms' },
      { text: 'Relax your jaw, your eyes and your forehead.', seconds: 50, move: 'restFace' },
      { text: 'Rest here. Your whole body is heavy and calm.', seconds: 60, move: 'restAll' },
    ],
  },
];

export const yogaById = (id: string | undefined) => YOGA.find((y) => y.id === id);
