// Keeps the nudge plan fresh: makes it again when tasks, settings, Focus or "Later" change and
// when the app comes back, then hands the coming nudges to the phone (if you allowed it).
import { router } from 'expo-router';
import { AppState } from 'react-native';

import { useFocus } from '@/data/focus';
import { cancelNudges, getPermission, listenToTaps, scheduleNudges, setUpNotifications, type NotifyResponse } from '@/data/notify';
import { currentWins, makePlan, nudgeMessage, NUDGES, reminderItems, runNudgeAction, useNudges } from '@/data/nudges';
import { useStore } from '@/data/store';

let started = false;
let timer: ReturnType<typeof setTimeout> | undefined;

async function run() {
  const plan = makePlan();
  useNudges.getState().setPlanned(plan);
  try {
    if (useNudges.getState().permission !== 'granted') return await cancelNudges();
    const wins = currentWins();
    const now = Date.now();
    await scheduleNudges([
      ...reminderItems(now),
      ...plan
        .filter((n) => n.at > now)
        .map((n) => ({ kind: n.kind, at: n.at, title: NUDGES[n.kind].title, body: nudgeMessage(n.kind, wins) })),
    ]);
  } catch {
    // Notifications not available: the Nudges screen still works.
  }
}

/** Plan again soon (several changes in a row only plan once). */
export function replanNudges() {
  clearTimeout(timer);
  timer = setTimeout(run, 400);
}

export async function refreshPermission() {
  useNudges.getState().setPermission(await getPermission());
}

function onTap(r: NotifyResponse) {
  // Give the screens a moment to be ready when the tap opened the app.
  setTimeout(() => {
    if (r.kind === 'reminder') router.navigate('/');
    else if (r.action === 'later') useNudges.getState().later(r.kind);
    else if (r.action === 'go') runNudgeAction(r.kind);
    else router.navigate('/nudges');
  }, 500);
}

const hydrated = (s: { persist: { hasHydrated: () => boolean; onFinishHydration: (fn: () => void) => () => void } }) =>
  new Promise<void>((resolve) => {
    if (s.persist.hasHydrated()) return resolve();
    const stop = s.persist.onFinishHydration(() => {
      stop();
      resolve();
    });
  });

/** Call once when the app starts. Never asks for permission by itself. */
export async function startNudges() {
  if (started) return;
  started = true;
  await Promise.all([hydrated(useStore), hydrated(useNudges), hydrated(useFocus)]);
  setUpNotifications();
  listenToTaps(onTap);
  await refreshPermission();

  useStore.subscribe((s, prev) => {
    if (s.tasks !== prev.tasks || s.nudges !== prev.nudges || s.goodDays !== prev.goodDays || s.sessions !== prev.sessions || s.calendar !== prev.calendar || s.reminders !== prev.reminders || s.ticks !== prev.ticks || s.laters !== prev.laters || s.deadlineReminders !== prev.deadlineReminders) replanNudges();
  });
  useFocus.subscribe((s, prev) => {
    if (s.mode !== prev.mode || s.endsAt !== prev.endsAt) replanNudges();
  });
  useNudges.subscribe((s, prev) => {
    if (s.snoozedUntil !== prev.snoozedUntil || s.permission !== prev.permission) replanNudges();
  });
  AppState.addEventListener('change', (state) => {
    if (state === 'active') refreshPermission().then(replanNudges);
  });
  setInterval(replanNudges, 10 * 60_000); // keeps the orange dot and browser timers fresh
  run();
}
