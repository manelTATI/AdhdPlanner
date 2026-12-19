// Browser version of nudge notifications: uses the browser's own notifications if you allow them.
// They only appear while the app is open in a tab, and browsers don't show action buttons here,
// so a click just opens the Nudges screen.
import { NUDGES, type NudgeKind, type PhonePermission } from '@/data/nudges';

export type NotifyResponse = { kind: NudgeKind; action: 'later' | 'go' | 'open' };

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

export async function scheduleNudges(items: { kind: NudgeKind; at: number; title: string; body: string }[]) {
  await cancelNudges();
  if (!supported() || Notification.permission !== 'granted') return;
  const day = 24 * 60 * 60_000;
  for (const n of items) {
    const wait = n.at - Date.now();
    if (wait <= 0 || wait > day) continue; // the plan is made again when the app opens
    timers.push(
      setTimeout(() => {
        const note = new Notification(`${NUDGES[n.kind].emoji} ${n.title}`, { body: n.body, silent: true, tag: `nudge-${n.kind}` });
        note.onclick = () => {
          window.focus();
          onTapHandler?.({ kind: n.kind, action: 'open' });
          note.close();
        };
      }, wait),
    );
  }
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
