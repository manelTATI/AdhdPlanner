// All app data lives here, saved on the device (AsyncStorage on phones, localStorage on web).
// Screens only call these actions, so sync can be added later behind the same functions.
//
// Wins-only rules: points only go up (task +10, step +2, focus minute +1). Undoing a task
// takes back its own +10 but never drops below the score before that task.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { colors } from '@/theme';

export const MAX_TODAY = 5;
export const MAX_TEXT = 500;
export const POINTS = { task: 10, step: 2, focusMinute: 1 } as const;

/** Growth stages by points. */
export const STAGES = [
  { name: 'Seed', min: 0 },
  { name: 'Sprout', min: 100 },
  { name: 'Little tree', min: 200 },
  { name: 'Tree', min: 400 },
  { name: 'Forest', min: 800 },
] as const;

/** Stage name, level number (one level per 50 points, starting at 1) and the next stage. */
export function levelFor(score: number) {
  let i = 0;
  while (i + 1 < STAGES.length && score >= STAGES[i + 1].min) i++;
  return { stage: STAGES[i].name, level: Math.floor(score / 50) + 1, next: STAGES[i + 1] ?? null };
}

export type Tag = 'study' | 'work' | 'home' | 'easy';
export const TAGS: Record<Tag, { label: string; emoji: string; color: string }> = {
  study: { label: 'Study', emoji: '📚', color: colors.tagStudy },
  work: { label: 'Work', emoji: '💼', color: colors.tagWork },
  home: { label: 'Home', emoji: '🏠', color: colors.tagHome },
  easy: { label: 'Easy', emoji: '🌱', color: colors.tagEasy },
};

export type Step = { id: string; title: string; done: boolean; /** Already gave its +2. */ scored: boolean };
export type Task = {
  id: string;
  title: string;
  emoji: string;
  tag: Tag;
  steps: Step[];
  list: 'today' | 'someday';
  /** ISO time it was finished; null while open. */
  doneAt: string | null;
  /** Score just before it was finished (undo never goes below this). */
  scoreBefore: number | null;
  createdAt: string;
};
export type Thought = { id: string; text: string; createdAt: string; /** Set once made into a task. */ taskId: string | null };

export type NewTask = { title: string; emoji: string; tag: Tag; steps: { title: string; done: boolean }[]; list: 'today' | 'someday' };

/** Emoji guessed from words in a task title. */
export function suggestEmoji(title: string) {
  const t = title.toLowerCase();
  if (/\b(revise|revision|study|studying|exam|exams|homework|read)\b/.test(t)) return '📚';
  if (/\b(email|e-mail|mail|call|phone|reply|message)\b/.test(t)) return '✉️';
  if (/\b(clean|tidy|wash|laundry|dishes)\b/.test(t)) return '🧹';
  if (/\bwater\b/.test(t)) return '💧';
  if (/\b(buy|shop|shopping|groceries)\b/.test(t)) return '🛒';
  return '✨';
}

/** 2 or more days since the last open. */
export function isAway(lastOpenAt: string | null, now = new Date()) {
  return lastOpenAt != null && now.getTime() - new Date(lastOpenAt).getTime() >= 2 * 86_400_000;
}

export function newId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Local calendar day, e.g. 2026-12-18. */
export function dayKey(date: Date | string = new Date()) {
  const d = typeof date === 'string' ? new Date(date) : date;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

type State = {
  name: string;
  score: number;
  focusMinutes: number;
  /** Days with at least one thing done. Nothing ever breaks a streak. */
  goodDays: string[];
  guideSeen: boolean;
  lastOpenAt: string | null;
  tasks: Task[];
  thoughts: Thought[];

  /** 'full' when the task is for Today and Today already has 5 open tasks. */
  addTask: (input: NewTask) => { ok: true; id: string } | { ok: false; reason: 'empty' | 'full' };
  completeTask: (id: string) => void;
  undoTask: (id: string) => void;
  toggleStep: (taskId: string, stepId: string) => void;
  addFocusMinutes: (minutes: number) => void;
  addThought: (text: string) => boolean;
  letGo: (thoughtId: string) => void;
  linkThought: (thoughtId: string, taskId: string) => void;
  setGuideSeen: () => void;
  /** Call once per app open; returns true when it has been 2+ days since the last open. */
  registerOpen: () => boolean;
};

function seedData(): Pick<State, 'score' | 'goodDays' | 'tasks' | 'thoughts'> {
  const now = new Date().toISOString();
  const step = (title: string, done = false): Step => ({ id: newId(), title, done, scored: done });
  const task = (title: string, emoji: string, tag: Tag, steps: Step[], doneAt: string | null = null): Task => ({
    id: newId(),
    title,
    emoji,
    tag,
    steps,
    list: 'today',
    doneAt,
    scoreBefore: doneAt ? 110 : null,
    createdAt: now,
  });
  return {
    score: 120,
    goodDays: [dayKey()],
    tasks: [
      task('Revise chapter 3', '📚', 'study', [
        step('Open the book', true),
        step('Read pages 40 to 45'),
        step('Write 3 key points'),
        step('Quiz myself'),
      ]),
      task('Reply to teacher email', '✉️', 'work', [step('Open the email'), step('Write two lines')]),
      task('Drink a glass of water', '💧', 'easy', [step('Fill a glass', true)], now),
      task('Tidy the desk', '🧹', 'home', [
        step('Clear the cups', true),
        step('Bin old papers', true),
        step('Stack the books'),
        step('Wipe the surface'),
        step('Put pens away'),
      ]),
    ],
    thoughts: [],
  };
}

const addGoodDay = (days: string[]) => (days.includes(dayKey()) ? days : [...days, dayKey()]);

export const useStore = create<State>()(
  persist(
    (set, get) => {
      const updateTask = (id: string, change: (t: Task) => Partial<Task>) =>
        set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...change(t) } : t)) }));

      return {
        name: 'Manel',
        focusMinutes: 0,
        guideSeen: false,
        lastOpenAt: null,
        ...seedData(),

        addTask: (input) => {
          const title = input.title.trim().slice(0, MAX_TEXT);
          if (!title) return { ok: false, reason: 'empty' };
          if (input.list === 'today' && selectOpenToday(get()).length >= MAX_TODAY) return { ok: false, reason: 'full' };
          const id = newId();
          // Steps ticked while creating the task give no points (scored), so nothing can be farmed.
          const steps = input.steps
            .map((s) => ({ title: s.title.trim().slice(0, MAX_TEXT), done: s.done }))
            .filter((s) => s.title)
            .map((s) => ({ id: newId(), title: s.title, done: s.done, scored: s.done }));
          set((s) => ({
            tasks: [
              ...s.tasks,
              { id, title, emoji: input.emoji, tag: input.tag, steps, list: input.list, doneAt: null, scoreBefore: null, createdAt: new Date().toISOString() },
            ],
          }));
          return { ok: true, id };
        },

        completeTask: (id) => {
          const t = get().tasks.find((x) => x.id === id);
          if (!t || t.doneAt) return;
          set((s) => ({ score: s.score + POINTS.task, goodDays: addGoodDay(s.goodDays) }));
          updateTask(id, () => ({ doneAt: new Date().toISOString(), scoreBefore: get().score - POINTS.task }));
        },

        undoTask: (id) => {
          const t = get().tasks.find((x) => x.id === id);
          if (!t || !t.doneAt) return;
          set((s) => ({ score: Math.max(s.score - POINTS.task, t.scoreBefore ?? 0) }));
          updateTask(id, () => ({ doneAt: null, scoreBefore: null }));
        },

        toggleStep: (taskId, stepId) => {
          const step = get().tasks.find((t) => t.id === taskId)?.steps.find((st) => st.id === stepId);
          if (!step) return;
          const scores = !step.done && !step.scored;
          if (scores) set((s) => ({ score: s.score + POINTS.step, goodDays: addGoodDay(s.goodDays) }));
          updateTask(taskId, (t) => ({
            steps: t.steps.map((st) => (st.id === stepId ? { ...st, done: !st.done, scored: st.scored || scores } : st)),
          }));
        },

        addFocusMinutes: (minutes) => {
          if (minutes <= 0) return;
          set((s) => ({
            focusMinutes: s.focusMinutes + minutes,
            score: s.score + minutes * POINTS.focusMinute,
            goodDays: addGoodDay(s.goodDays),
          }));
        },

        addThought: (raw) => {
          const text = raw.trim().slice(0, MAX_TEXT);
          if (!text) return false;
          set((s) => ({ thoughts: [{ id: newId(), text, createdAt: new Date().toISOString(), taskId: null }, ...s.thoughts] }));
          return true;
        },
        letGo: (thoughtId) => set((s) => ({ thoughts: s.thoughts.filter((t) => t.id !== thoughtId) })),
        linkThought: (thoughtId, taskId) =>
          set((s) => ({ thoughts: s.thoughts.map((t) => (t.id === thoughtId ? { ...t, taskId } : t)) })),

        setGuideSeen: () => set({ guideSeen: true }),

        registerOpen: () => {
          const now = new Date();
          const away = isAway(get().lastOpenAt, now);
          set((s) => ({
            lastOpenAt: now.toISOString(),
            // After time away, old open Today tasks quietly move to Someday.
            tasks: away ? s.tasks.map((t) => (t.list === 'today' && !t.doneAt ? { ...t, list: 'someday' } : t)) : s.tasks,
          }));
          return away;
        },
      };
    },
    {
      name: 'adhd-planner/store',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ name, score, focusMinutes, goodDays, guideSeen, lastOpenAt, tasks, thoughts }) => ({
        name,
        score,
        focusMinutes,
        goodDays,
        guideSeen,
        lastOpenAt,
        tasks,
        thoughts,
      }),
    },
  ),
);

type Data = Pick<State, 'tasks'>;
export const selectOpenToday = (s: Data) => s.tasks.filter((t) => t.list === 'today' && !t.doneAt);
export const selectDoneToday = (s: Data) => s.tasks.filter((t) => t.doneAt && dayKey(t.doneAt) === dayKey());

/** The profile photo, kept apart so the big image is not rewritten on every task change. */
type Profile = { photo: string | null; setPhoto: (photo: string | null) => void };
export const useProfile = create<Profile>()(
  persist((set) => ({ photo: null, setPhoto: (photo) => set({ photo }) }), {
    name: 'adhd-planner/profile',
    storage: createJSONStorage(() => AsyncStorage),
    partialize: ({ photo }) => ({ photo }),
  }),
);

/** True once saved data has been loaded. */
export function useStoreHydrated() {
  const store = useSyncExternalStore(useStore.persist.onFinishHydration, useStore.persist.hasHydrated);
  const profile = useSyncExternalStore(useProfile.persist.onFinishHydration, useProfile.persist.hasHydrated);
  return store && profile;
}
