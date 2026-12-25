// Mochi's gentle nudges: what they say, when they may come, and what their buttons do.
//
// Rules: at most 3 a day (1 on "Rarely", none on "Off"), never in quiet hours, never two within
// 2 hours, never during a Focus session. "Later" asks again 30 minutes later.
// The plan is made here for both the Nudges screen (orange dot, cards) and phone notifications.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';

import { useFocus } from '@/data/focus';
import { inQuietHours, LATER_MS, planNudges, type NudgeKind, type PlannedNudge, type Wins } from '@/data/nudgePlan';
import { entries } from '@/data/calendar';
import { goalsOf } from '@/data/goals';
import { dueNow, planCalendar, planDeadlines, planReminders } from '@/data/reminderRules';
import { dayKey, selectDoneToday, selectOpenToday, useStore } from '@/data/store';

export * from '@/data/nudgePlan';

/** What goes to the phone: one of Mochi's nudges, your own reminder, calendar entry or deadline, or the end of the timer. */
export type NotifyItem = { kind: NudgeKind | 'reminder' | 'timer'; at: number; title: string; body: string; /** The page a tap opens. */ to?: '/' | '/calendar' | '/focus' };
/** Phones keep about 60 planned notifications; the soonest go first. */
const MAX_ITEMS = 50;

export function currentWins(): Wins {
  const s = useStore.getState();
  return { days: s.goodDays.length, tasks: s.tasks.filter((t) => t.doneAt).length };
}

// ---- Saved state ----

export type PhonePermission = 'unknown' | 'granted' | 'denied';

type NudgeState = {
  /** Planned nudges (future and past; past ones are "given"). Only the last 2 days are kept. */
  planned: PlannedNudge[];
  snoozedUntil: Partial<Record<NudgeKind, number>>;
  /** Water "Done": hide that card for the day. */
  doneOn: Partial<Record<NudgeKind, string>>;
  /** Last time the Nudges screen was opened (for the orange dot). */
  seenAt: number;
  /** Tapped "Not now" on the phone-nudges explainer. */
  explainerDismissed: boolean;
  permission: PhonePermission;

  setPlanned: (planned: PlannedNudge[]) => void;
  markSeen: () => void;
  later: (kind: NudgeKind) => void;
  setPermission: (permission: PhonePermission) => void;
  dismissExplainer: () => void;
};

export const useNudges = create<NudgeState>()(
  persist(
    (set) => ({
      planned: [],
      snoozedUntil: {},
      doneOn: {},
      seenAt: Date.now(),
      explainerDismissed: false,
      permission: 'unknown',

      setPlanned: (planned) => set({ planned }),
      markSeen: () => set({ seenAt: Date.now() }),
      later: (kind) => set((s) => ({ snoozedUntil: { ...s.snoozedUntil, [kind]: Date.now() + LATER_MS } })),
      setPermission: (permission) => set({ permission }),
      dismissExplainer: () => set({ explainerDismissed: true }),
    }),
    { name: 'adhd-planner/nudges', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

/** Nudges whose time has come and gone. */
export const givenNudges = (planned: PlannedNudge[], now = Date.now()) => planned.filter((n) => n.at <= now);

/** Something new since the Nudges screen was last opened. */
export function hasNewNudge(s: Pick<NudgeState, 'planned' | 'seenAt'>, now = Date.now()) {
  return s.planned.some((n) => n.at > s.seenAt && n.at <= now);
}

/** For the orange dots on the bell and in the side menu. */
export function useHasNewNudge() {
  const s = useNudges(useShallow((x) => ({ planned: x.planned, seenAt: x.seenAt })));
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  const due = useStore(useShallow((x) => ({ reminders: x.reminders, ticks: x.ticks, laters: x.laters })));
  return hasNewNudge(s, now) || dueNow(due, now).length > 0;
}

/** Make a fresh plan from the current tasks, settings, focus and what was already given. */
export function makePlan(now = Date.now()): PlannedNudge[] {
  const n = useNudges.getState();
  const s = useStore.getState();
  const f = useFocus.getState();
  const twoDaysAgo = now - 2 * 24 * 60 * 60_000;
  const given = givenNudges(n.planned, now).filter((x) => x.at > twoDaysAgo);
  const future = planNudges({
    now,
    settings: s.nudges,
    wins: currentWins(),
    doneToday: selectDoneToday(s).length > 0,
    focusUntil: f.mode === 'running' ? f.endsAt : null,
    given,
    snoozedUntil: n.snoozedUntil,
    focusMinutesToday: s.sessions.filter((x) => dayKey(x.finishedAt) === dayKey(new Date(now).toISOString())).reduce((a, x) => a + x.minutes, 0),
  });
  return [...given, ...future];
}

/** Your own reminders, calendar entries and the deadlines, for the phone. "Off" for Mochi's nudges doesn't silence these. */
export function reminderItems(now = Date.now()): NotifyItem[] {
  const s = useStore.getState();
  const f = useFocus.getState();
  const focusUntil = f.mode === 'running' ? f.endsAt : null;
  const mine = planReminders(s, now, focusUntil);
  // What you are already working on doesn't ring.
  const busy = (i: { id: string; taskId: string | null }) => focusUntil !== null && (i.id === f.itemId || (i.taskId !== null && i.taskId === f.taskId));
  const plan = planCalendar(entries(s).filter((i) => !busy(i)), now, focusUntil);
  const deadlines = s.deadlineReminders ? planDeadlines(goalsOf(s, dayKey(new Date(now))), now, (at) => inQuietHours(at, s.nudges), s.nudges.quietEnd) : [];
  return [
    ...mine.map((x): NotifyItem => ({ kind: 'reminder', to: '/', ...x })),
    ...[...plan, ...deadlines].map((x): NotifyItem => ({ kind: 'reminder', to: '/calendar', ...x })),
  ]
    .sort((a, b) => a.at - b.at)
    .slice(0, MAX_ITEMS);
}

/** "Time is up", for when you are not looking at the app. */
export function timerItem(): NotifyItem | null {
  const f = useFocus.getState();
  if (f.endsAt === null || (f.mode !== 'running' && f.mode !== 'break')) return null;
  return f.mode === 'running'
    ? { kind: 'timer', at: f.endsAt, title: '🔔 Ring ring! Time is up', body: f.kind === 25 ? 'You did it. Now take a break 🍵' : 'Nice, you started 🌱', to: '/focus' }
    : { kind: 'timer', at: f.endsAt, title: '🍵 Break is over', body: 'Ready when you are. No rush.', to: '/focus' };
}

// ---- What the buttons do ----

export function runNudgeAction(kind: NudgeKind) {
  if (kind === 'start') {
    const first = selectOpenToday(useStore.getState())[0];
    router.navigate({ pathname: '/focus', params: { mode: '2', ...(first ? { taskId: first.id } : {}) } });
  } else if (kind === 'yoga') {
    router.navigate('/relax');
  } else if (kind === 'water') {
    useNudges.setState((s) => ({ doneOn: { ...s.doneOn, water: dayKey() } })); // no tracking, no points
  } else {
    router.navigate('/me');
  }
}
