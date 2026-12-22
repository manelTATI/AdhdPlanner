// Watches the Focus timer for the whole app, on any tab: when the time is up it finishes the round
// and plays a short sound. Another sound plays when the break is over. On web, the browser tab shows
// the time left.
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { AppState, Platform } from 'react-native';

import { formatClock, useFocus } from '@/data/focus';
import { useStore } from '@/data/store';
import { celebrate } from '@/lib/feedback';
import { setTabTitle } from '@/lib/tabTitle';
import { startTicker } from '@/lib/ticker';

const FILES = {
  roundDone: require('../../assets/sounds/round-done.m4a'),
  breakOver: require('../../assets/sounds/break-over.m4a'),
};
type Sound = keyof typeof FILES;

/** Coming back much later: no surprise sound. */
const TOO_LATE_MS = 2 * 60_000;

const players: Partial<Record<Sound, AudioPlayer>> = {};
const playerFor = (sound: Sound) => (players[sound] ??= createAudioPlayer(FILES[sound]));

function ring(sound: Sound) {
  try {
    const p = playerFor(sound);
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {
    // The sound is a bonus: the timer works without it.
  }
}

/** Browsers (above all on iPhone) only play a sound by itself after a tap has started it once, so the first tap does that, silently. */
function unlockOnFirstTap() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const unlock = () => {
    for (const sound of Object.keys(FILES) as Sound[]) {
      try {
        const p = playerFor(sound);
        p.muted = true;
        p.play();
        p.pause();
        p.muted = false;
      } catch {
        // Not allowed here: no sound, the timer still works.
      }
    }
  };
  document.addEventListener('click', unlock, { once: true, capture: true });
}

/** The break that already rang (its end time), so it rings once. */
let rangFor: number | null = null;

function check() {
  if (!useStore.persist.hasHydrated()) return; // the points must be loaded before a round adds to them
  const { mode, endsAt, complete } = useFocus.getState();
  if (endsAt == null) return;
  const late = Date.now() - endsAt;
  if (late < 0) return;
  if (mode === 'running') {
    complete();
    celebrate();
    if (late < TOO_LATE_MS) ring('roundDone');
  } else if (mode === 'break' && rangFor !== endsAt) {
    rangFor = endsAt;
    if (late < TOO_LATE_MS) ring('breakOver');
  }
}

function showTime() {
  const { mode, endsAt, remainingMs } = useFocus.getState();
  const left = endsAt != null ? Math.max(0, endsAt - Date.now()) : 0;
  if (mode === 'running') setTabTitle(`🌱 ${formatClock(left)} Focus`);
  else if (mode === 'paused') setTabTitle(`⏸ ${formatClock(remainingMs ?? 0)} Paused`);
  else if (mode === 'break') setTabTitle(left > 0 ? `☕ ${formatClock(left)} Break` : '🔔 Break is over');
  else if (mode === 'started') setTabTitle('🔔 2 minutes done');
  else setTabTitle(null);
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
