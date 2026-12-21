// "Remind me if I leave": while a focus round runs, leaving the app makes Mochi send one notification.
// iPhone only allows this in the app opened from the Home Screen, and only through a service worker
// (public/sw.js). Nothing leaves the phone: no server, no push.
import { listApps, useDistractions } from '@/data/distractions';
import { MIN, useFocus } from '@/data/focus';

import { canAddToHomeScreen } from './homeScreen';

export type LeaveSupport = 'ok' | 'needs-home-screen' | 'blocked' | 'none';

const TAG = 'mochi-leave';
let reg: ServiceWorkerRegistration | null = null;
let started = false;

const hasApi = () => typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator;

export function leaveSupport(): LeaveSupport {
  if (!hasApi()) return canAddToHomeScreen() === 'iphone' ? 'needs-home-screen' : 'none';
  if (Notification.permission === 'denied') return 'blocked';
  return 'ok';
}

async function registration() {
  if (reg) return reg;
  await navigator.serviceWorker.register('/sw.js');
  reg = await navigator.serviceWorker.ready;
  return reg;
}

/** Asks for notifications (must come from a tap) and shows a first one so you see what it looks like. */
export async function turnOnLeaveReminder(): Promise<LeaveSupport> {
  if (!hasApi()) return leaveSupport();
  try {
    const answer = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (answer !== 'granted') return answer === 'denied' ? 'blocked' : 'ok';
    const r = await registration();
    await r.showNotification('🌱 Mochi is ready', { body: 'This is how I will remind you if you leave during focus.', tag: TAG, data: { url: '/focus' } });
    useDistractions.getState().setLeaveReminder(true);
    return 'ok';
  } catch {
    return 'none';
  }
}

function remindNow() {
  const f = useFocus.getState();
  const d = useDistractions.getState();
  if (!d.leaveReminder || f.mode !== 'running' || f.endsAt == null || !reg || Notification.permission !== 'granted') return;
  const left = Math.max(1, Math.ceil((f.endsAt - Date.now()) / MIN));
  const apps = d.apps.length > 0 ? `${listApps(d.apps)} can wait. ` : '';
  void reg
    .showNotification('🌱 Your focus is still growing', {
      body: `${left} min left. ${apps}Tap to come back to Mochi.`,
      tag: TAG,
      data: { url: '/focus' },
    })
    .catch(() => {});
}

async function clearReminders() {
  try {
    (await reg?.getNotifications({ tag: TAG }))?.forEach((n) => n.close());
  } catch {
    // nothing to clear
  }
}

/** Listens for leaving the app. Called once at start; does nothing until the switch is on. */
export function startLeaveReminder() {
  if (started || !hasApi()) return;
  started = true;
  // Get the service worker ready ahead of time: after leaving, the page only has a moment.
  if (Notification.permission === 'granted') void registration().catch(() => {});
  let sent = false;
  const onHide = () => {
    if (sent) return;
    sent = true;
    remindNow();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') onHide();
    else {
      sent = false;
      void clearReminders();
    }
  });
  window.addEventListener('pagehide', onHide);
}
