// Watches the Focus timer for the whole app, on any tab: when the time is up it finishes the round
// and rings. Another sound plays when the break is over. On web, the browser tab shows
// the time left.
import { AppState } from 'react-native';

import { formatClock, MIN, timeLeft, useClock, useFocus } from '@/data/focus';
import { showNow } from '@/data/notify';
import { timerItem } from '@/data/nudges';
import { setTimerOnLockScreen } from '@/data/player';
import { useStore } from '@/data/store';
import { celebrate } from '@/lib/feedback';
import { ring, TOO_LATE_MS, unlockOnFirstTap } from '@/lib/ring';
import { setTabTitle } from '@/lib/tabTitle';
import { startTicker } from '@/lib/ticker';

/** The break that already rang (its end time), so it rings once. */
let rangFor: number | null = null;

function check() {
  if (!useStore.persist.hasHydrated()) return; // the points must be loaded before a round adds to them
  const { mode, endsAt, complete } = useFocus.getState();
  if (endsAt == null) return;
  const late = Date.now() - endsAt;
  if (late < 0) return;
  const item = timerItem();
  const call = (sound: 'ring' | 'breakOver') => {
    if (late >= TOO_LATE_MS) return;
    ring(sound);
    if (item && AppState.currentState !== 'active') showNow(item); // you are looking at something else
  };
  if (mode === 'running') {
    complete();
    celebrate();
    call('ring');
  } else if (mode === 'break' && rangFor !== endsAt) {
    rangFor = endsAt;
    call('breakOver');
  }
}

/** Moves the clock on and shows the same time in the tab title as on the Focus page. */
function showTime() {
  const now = Date.now();
  useClock.setState({ now });
  const f = useFocus.getState();
  const left = timeLeft(f, now);
  setTabTitle(left > 0 ? formatClock(left) : null);
  // On the lock screen: the end time stays right even if the phone stops updating the minutes.
  const name = f.mode === 'break' ? '🍵 Break' : '🌱 Focus';
  const end = new Date(f.endsAt ?? now);
  const until = `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`;
  setTimerOnLockScreen(left > 0 ? { title: f.mode === 'paused' ? `${name} paused` : `${name} until ${until}`, artist: `${Math.ceil(left / MIN)} min left` } : null);
}

function tick() {
  check();
  showTime();
}

let started = false;

/** Call once when the app starts. */
export function startFocusSounds() {
  if (started) return;
  started = true;
  unlockOnFirstTap();

  // Tick every second, only while the timer is in use.
  let stop: (() => void) | undefined;
  const follow = () => {
    const active = useFocus.getState().mode !== 'idle';
    if (active) stop ??= startTicker(tick);
    else {
      stop?.();
      stop = undefined;
    }
    showTime();
  };
  useFocus.subscribe(follow);
  follow();
  AppState.addEventListener('change', (state) => {
    if (state === 'active') tick();
  });
}
