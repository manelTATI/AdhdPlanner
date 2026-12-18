// Focus timer state. Stores timestamps (not a ticking counter), so the timer stays right
// when the app is closed, backgrounded or the page reloads.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export const FOCUS_MS = 25 * 60_000;
export const BREAK_MS = 5 * 60_000;
export const EXTEND_MS = 10 * 60_000;

export type FocusPhase = 'idle' | 'focus' | 'break';

type FocusState = {
  phase: FocusPhase;
  /** Task being focused on (null = just focusing). Also the one picked while idle. */
  taskId: string | null;
  startedAt: number | null;
  endsAt: number | null;
  /** Minutes focused in the round that just ended; shown as a small win. */
  lastMinutes: number | null;
  pickTask: (taskId: string | null) => void;
  start: () => void;
  addTen: () => void;
  /** End the focus round now (early or after time is up). */
  finish: () => void;
  startBreak: () => void;
  /** Back to idle, e.g. skipping a break. */
  stop: () => void;
};

export const useFocus = create<FocusState>()(
  persist(
    (set, get) => ({
      phase: 'idle',
      taskId: null,
      startedAt: null,
      endsAt: null,
      lastMinutes: null,
      pickTask: (taskId) => set({ taskId }),
      start: () => {
        const now = Date.now();
        set({ phase: 'focus', startedAt: now, endsAt: now + FOCUS_MS, lastMinutes: null });
      },
      addTen: () => {
        const { endsAt } = get();
        if (endsAt == null) return;
        // If time already ran out, the extra 10 minutes start now.
        set({ endsAt: Math.max(endsAt, Date.now()) + EXTEND_MS });
      },
      finish: () => {
        const { startedAt, endsAt } = get();
        const end = Math.min(Date.now(), endsAt ?? Date.now());
        const minutes = startedAt == null ? 0 : Math.max(0, Math.round((end - startedAt) / 60_000));
        set({ phase: 'idle', startedAt: null, endsAt: null, lastMinutes: minutes });
      },
      startBreak: () => {
        const now = Date.now();
        set({ phase: 'break', startedAt: now, endsAt: now + BREAK_MS, lastMinutes: null });
      },
      stop: () => set({ phase: 'idle', startedAt: null, endsAt: null }),
    }),
    {
      name: 'adhd-planner/focus',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ phase, taskId, startedAt, endsAt, lastMinutes }) => ({ phase, taskId, startedAt, endsAt, lastMinutes }),
    },
  ),
);

/** True once the saved timer has been loaded from storage. */
export function useFocusHydrated() {
  return useSyncExternalStore(useFocus.persist.onFinishHydration, useFocus.persist.hasHydrated);
}

/** Current time, refreshed every second while `active`. */
export function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    const id = setInterval(tick, 1000);
    const first = setTimeout(tick, 0); // catch up straight away after starting
    return () => {
      clearInterval(id);
      clearTimeout(first);
    };
  }, [active]);
  return now;
}

/** Plant stage from minutes focused: 0 seed, 1 sprout, 2 young plant, 3 in flower (25 min). */
export function plantStage(elapsedMs: number) {
  if (elapsedMs >= FOCUS_MS) return 3;
  return Math.min(2, Math.floor((elapsedMs / FOCUS_MS) * 3)) as 0 | 1 | 2;
}

export function formatClock(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
