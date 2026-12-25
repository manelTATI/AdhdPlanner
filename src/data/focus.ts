// Focus timer. Stores timestamps (not a ticking counter), so the time stays right when the
// app is closed, backgrounded or the page reloads.
//
// mode: idle → running ⇄ paused → (time up) → break (after 25) or started (after 2) → idle.
// You can also start a break yourself: idle → break → idle.
// Every focused minute gives +1 point (see addFocusMinutes in store.ts).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { useStore } from '@/data/store';

export const MIN = 60_000;
/** Break lengths to choose from, in minutes. */
export const BREAKS = [5, 10, 15] as const;
export type BreakMinutes = (typeof BREAKS)[number];

export type FocusKind = 25 | 2;
export type FocusMode = 'idle' | 'running' | 'paused' | 'started' | 'break';

type FocusState = {
  mode: FocusMode;
  kind: FocusKind;
  taskId: string | null;
  /** The calendar entry you work on, when it has no task of its own. */
  itemId: string | null;
  /** Running: when the round ends. Break: when the break ends. */
  endsAt: number | null;
  /** Paused: time still to go. */
  remainingMs: number | null;
  /** The break length you chose last; also used for the break after a 25-minute round. */
  breakMin: BreakMinutes;
  /** How grown the plant is (0..1); kept after stopping early. */
  growth: number;

  pickTask: (taskId: string | null, itemId?: string | null) => void;
  start: (kind: FocusKind) => void;
  startBreak: (minutes: BreakMinutes) => void;
  pause: () => void;
  resume: () => void;
  /** Stop before the end: the minutes done still count, the plant keeps what it grew. Returns those minutes. */
  stopEarly: () => number;
  /** Called when the clock reaches zero. */
  complete: () => void;
  /** After a 2-minute start, carry on with a full 25. */
  keepGoing: () => void;
  backToIdle: () => void;
};

const durationOf = (kind: FocusKind) => kind * MIN;

/** Plant starts 30% grown and grows with the round. */
export const plantGrowth = (doneFraction: number) => 0.3 + 0.7 * Math.max(0, Math.min(1, doneFraction));

/** Saves the focus session (+1 point per minute). */
function award(ms: number, kind: FocusKind, taskId: string | null) {
  const minutes = Math.round(ms / MIN);
  useStore.getState().addFocusMinutes(minutes, { kind: kind === 2 ? '2' : '25', taskId });
  return minutes;
}

export const useFocus = create<FocusState>()(
  persist(
    (set, get) => {
      const remaining = () => {
        const s = get();
        if (s.mode === 'running' && s.endsAt != null) return Math.max(0, s.endsAt - Date.now());
        if (s.mode === 'paused' && s.remainingMs != null) return s.remainingMs;
        return durationOf(s.kind);
      };

      return {
        mode: 'idle',
        kind: 25,
        taskId: null,
        itemId: null,
        endsAt: null,
        remainingMs: null,
        breakMin: 5,
        growth: 0.3,

        pickTask: (taskId, itemId = null) => set({ taskId, itemId }),
        start: (kind) => set({ mode: 'running', kind, endsAt: Date.now() + durationOf(kind), remainingMs: null, growth: 0.3 }),
        startBreak: (minutes) => set({ mode: 'break', breakMin: minutes, endsAt: Date.now() + minutes * MIN, remainingMs: null }),
        pause: () => {
          if (get().mode !== 'running') return;
          set({ mode: 'paused', remainingMs: remaining(), endsAt: null });
        },
        resume: () => {
          const { mode, remainingMs } = get();
          if (mode !== 'paused' || remainingMs == null) return;
          set({ mode: 'running', endsAt: Date.now() + remainingMs, remainingMs: null });
        },
        stopEarly: () => {
          const s = get();
          if (s.mode !== 'running' && s.mode !== 'paused') return 0;
          const done = durationOf(s.kind) - remaining();
          const minutes = award(done, s.kind, s.taskId);
          set({ mode: 'idle', endsAt: null, remainingMs: null, growth: plantGrowth(done / durationOf(s.kind)) });
          return minutes;
        },
        complete: () => {
          const s = get();
          if (s.mode !== 'running') return;
          award(durationOf(s.kind), s.kind, s.taskId);
          if (s.kind === 25) set({ mode: 'break', endsAt: Date.now() + s.breakMin * MIN, remainingMs: null, growth: 1 });
          else set({ mode: 'started', endsAt: null, remainingMs: null, growth: 1 });
        },
        keepGoing: () => get().start(25),
        backToIdle: () => set({ mode: 'idle', endsAt: null, remainingMs: null, kind: 25 }),
      };
    },
    {
      name: 'adhd-planner/focus-v2',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ mode, kind, taskId, itemId, endsAt, remainingMs, breakMin, growth }) => ({ mode, kind, taskId, itemId, endsAt, remainingMs, breakMin, growth }),
    },
  ),
);

export const focusDuration = durationOf;

/** True once the saved timer has been loaded from storage. */
export function useFocusHydrated() {
  return useSyncExternalStore(useFocus.persist.onFinishHydration, useFocus.persist.hasHydrated);
}

/** The one clock of the timer (focusSounds.ts moves it every second), so every place shows the same time. */
export const useClock = create<{ now: number }>()(() => ({ now: Date.now() }));

/** Time left at `now`, from the saved end time. 0 when no timer is going. */
export function timeLeft({ mode, endsAt, remainingMs }: Pick<FocusState, 'mode' | 'endsAt' | 'remainingMs'>, now: number) {
  if (mode === 'paused') return remainingMs ?? 0;
  return endsAt != null ? Math.max(0, endsAt - now) : 0;
}

export function formatClock(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}
