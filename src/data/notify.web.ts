// Browser version of nudge notifications: uses the browser's own notifications if you allow them.
// They only appear while the app is open. Phones only allow them through the service worker (public/sw.js).
// There are no action buttons here: a click opens the app.
import { ring, TOO_LATE_MS } from '@/lib/ring';
import { NUDGES, type NotifyItem, type PhonePermission } from '@/data/nudges';

export type NotifyResponse = { kind: NotifyItem['kind']; action: 'later' | 'go' | 'open'; to?: NotifyItem['to'] };

const supported = () => typeof window !== 'undefined' && 'Notification' in window;
let timers: ReturnType<typeof setTimeout>[] = [];
let onTapHandler: ((r: NotifyResponse) => void) | null = null;

export function setUpNotifications() {
  return Promise.resolve();
}

const toPermission = (p: NotificationPermission): PhonePermission => (p === 'granted' ? 'granted' : p === 'denied' ? 'denied' : 'unknown');

export async function getPermission(): Promise<PhonePermission> {
  return supported() ? toPermission(Notification.permission) : 'denied';
}

export async function askPermission(): Promise<PhonePermission> {
  if (!supported()) return 'denied';
  try {
    return toPermission(await Notification.requestPermission());
  } catch {
    return 'denied';
  }
}

async function show(n: NotifyItem) {
  const mine = n.kind === 'reminder' || n.kind === 'timer';
  if (n.kind === 'reminder' && Date.now() - n.at < TOO_LATE_MS) ring('ring'); // also without permission for notifications
  if (!supported() || Notification.permission !== 'granted') return;
  const title = n.kind === 'reminder' || n.kind === 'timer' ? n.title : `${NUDGES[n.kind].emoji} ${n.title}`;
  const options = { body: n.body, silent: !mine, tag: n.kind === 'timer' ? 'timer' : mine ? `reminder-${n.title}` : `nudge-${n.kind}` };
  try {
    if ('serviceWorker' in navigator) {
      await navigator.serviceWorker.register('/sw.js');
      const reg = await navigator.serviceWorker.ready;
      return await reg.showNotification(title, { ...options, data: { url: n.to ?? '/nudges' } });
    }
  } catch {
    // no service worker here: use the simple kind
  }
  const note = new Notification(title, options);
  note.onclick = () => {
    window.focus();
    onTapHandler?.({ kind: n.kind, action: 'open', to: n.to });
    note.close();
  };
}

export async function scheduleNudges(items: NotifyItem[]) {
  await cancelNudges();
  const day = 24 * 60 * 60_000;
  for (const n of items) {
    const wait = n.at - Date.now();
    if (wait <= 0 || wait > day) continue; // the plan is made again when the app opens
    timers.push(setTimeout(() => void show(n).catch(() => {}), wait));
  }
}

/** Shows one straight away. */
export function showNow(n: NotifyItem) {
  void show(n).catch(() => {});
}

export async function cancelNudges() {
  timers.forEach(clearTimeout);
  timers = [];
}

export function listenToTaps(onTap: (r: NotifyResponse) => void) {
  onTapHandler = onTap;
  return () => {
    onTapHandler = null;
  };
}
