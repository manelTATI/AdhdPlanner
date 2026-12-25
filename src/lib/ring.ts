// The app's own bell: "ring ring" when the time is up or a reminder is due, a soft bell when the break is over.
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { Platform } from 'react-native';

const FILES = {
  ring: require('../../assets/sounds/round-done.m4a'),
  breakOver: require('../../assets/sounds/break-over.m4a'),
};
type Sound = keyof typeof FILES;

/** Coming back much later: no surprise sound. */
export const TOO_LATE_MS = 2 * 60_000;

const players: Partial<Record<Sound, AudioPlayer>> = {};
const playerFor = (sound: Sound) => (players[sound] ??= createAudioPlayer(FILES[sound]));

export function ring(sound: Sound) {
  try {
    const p = playerFor(sound);
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {
    // The sound is a bonus: the timer works without it.
  }
}

/** Browsers (above all on iPhone) only play a sound by itself after a tap has started it once, so the first tap does that, silently. */
export function unlockOnFirstTap() {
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
