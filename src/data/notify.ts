// Phone notifications for Mochi's nudges (local only, no push). The browser version is notify.web.ts.
// No sound, no badge counts. Each one has its action button and "Later 💤".
import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { Platform } from 'react-native';

import { NUDGES, type NotifyItem, type NudgeKind, type PhonePermission } from '@/data/nudges';

const CHANNEL = 'nudges';
/** Your own reminders and deadlines may make a sound. */
const LOUD = 'reminders';
export const LATER_ACTION = 'later';
export const GO_ACTION = 'go';
export type NotifyResponse = { kind: NotifyItem['kind']; action: 'later' | 'go' | 'open' };

let ready: Promise<void> | null = null;

/** Sets up how nudges look. Safe to call many times. */
export function setUpNotifications() {
  ready ??= (async () => {
    Notifications.setNotificationHandler({
      handleNotification: async (n) => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: n.request.content.data?.kind === 'reminder', shouldSetBadge: false }),
    });
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: "Mochi's nudges",
        importance: AndroidImportance.DEFAULT,
        sound: null,
        enableVibrate: true,
        vibrationPattern: [0, 180], // one soft buzz
        showBadge: false,
      });
      await Notifications.setNotificationChannelAsync(LOUD, { name: 'My reminders', importance: AndroidImportance.HIGH, showBadge: false });
    }
    for (const kind of Object.keys(NUDGES) as NudgeKind[]) {
      await Notifications.setNotificationCategoryAsync(`nudge_${kind}`, [
        { identifier: GO_ACTION, buttonTitle: NUDGES[kind].action, options: { opensAppToForeground: kind !== 'water' } },
        { identifier: LATER_ACTION, buttonTitle: 'Later 💤', options: { opensAppToForeground: false } },
      ]);
    }
  })().catch(() => {});
  return ready;
}

function toPermission(p: Notifications.NotificationPermissionsStatus): PhonePermission {
  const iosStatus = p.ios?.status;
  if (iosStatus != null) {
    if (iosStatus === IosAuthorizationStatus.NOT_DETERMINED) return 'unknown';
    return iosStatus === IosAuthorizationStatus.DENIED ? 'denied' : 'granted';
  }
  if (p.granted) return 'granted';
  return p.canAskAgain ? 'unknown' : 'denied';
}

export async function getPermission(): Promise<PhonePermission> {
  try {
    return toPermission(await Notifications.getPermissionsAsync());
  } catch {
    return 'unknown';
  }
}

/** Only called after the friendly explainer card, never at app start. */
export async function askPermission(): Promise<PhonePermission> {
  try {
    return toPermission(
      await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: false, allowSound: true } }),
    );
  } catch {
    return 'denied';
  }
}

/** Replace every scheduled nudge with this list. */
export async function scheduleNudges(items: NotifyItem[]) {
  await setUpNotifications();
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const n of items) {
    if (n.kind === 'reminder') {
      await Notifications.scheduleNotificationAsync({
        content: { title: n.title, body: n.body, data: { kind: n.kind }, sound: true, interruptionLevel: 'active' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.at, channelId: LOUD },
      });
      continue;
    }
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `${NUDGES[n.kind].emoji} ${n.title}`,
        body: n.body,
        data: { kind: n.kind },
        sound: false,
        categoryIdentifier: `nudge_${n.kind}`,
        interruptionLevel: 'passive',
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.at, channelId: CHANNEL },
    });
  }
}

export async function cancelNudges() {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // nothing scheduled
  }
}

const handled = new Set<string>();

function toResponse(r: Notifications.NotificationResponse | null | undefined): NotifyResponse | null {
  const kind = r?.notification.request.content.data?.kind as NotifyItem['kind'] | undefined;
  if (!r || !kind || (kind !== 'reminder' && !(kind in NUDGES))) return null;
  const key = `${r.notification.request.identifier}:${r.actionIdentifier}`;
  if (handled.has(key)) return null; // the listener and the "last response" can both report one tap
  handled.add(key);
  const action = r.actionIdentifier === LATER_ACTION ? 'later' : r.actionIdentifier === GO_ACTION ? 'go' : 'open';
  return { kind, action };
}

/** Taps on a nudge (also the one that opened the app). Returns a stop function. */
export function listenToTaps(onTap: (r: NotifyResponse) => void) {
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    const t = toResponse(r);
    if (t) onTap(t);
    Notifications.clearLastNotificationResponseAsync().catch(() => {});
  });
  Notifications.getLastNotificationResponseAsync()
    .then((r) => {
      const t = toResponse(r);
      if (t) onTap(t);
      return Notifications.clearLastNotificationResponseAsync();
    })
    .catch(() => {});
  return () => sub.remove();
}
