// The mini player's playlist. To add a track: drop the file in assets/sounds/ and add one line here.
// Only use sounds you have a licence for (see assets/sounds/README.md).
import type { AudioSource } from 'expo-audio';

/** Which Focus chip plays this track. ('rain' is all nature sounds.) */
export type TrackKind = 'mozart' | 'rain' | 'piano' | 'lofi' | 'jazz' | 'noise';
/** The order in the sound list. */
export const KINDS: TrackKind[] = ['mozart', 'piano', 'lofi', 'jazz', 'rain', 'noise'];
export const KIND_LABEL: Record<TrackKind, string> = { mozart: 'Mozart', piano: 'Piano', lofi: 'Lofi', jazz: 'Jazz', rain: 'Nature', noise: 'Noise' };

export type Track = { id: string; title: string; kind: TrackKind; file: AudioSource };

export const PLAYLIST_NAME = 'Calm sounds';

export const TRACKS: Track[] = [
  { id: 'rain', title: 'Soft rain', kind: 'rain', file: require('../../assets/sounds/rain.wav') },
  { id: 'forest', title: 'Quiet forest', kind: 'rain', file: require('../../assets/sounds/forest.wav') },
  { id: 'morning-light', title: 'Morning light', kind: 'piano', file: require('../../assets/sounds/morning-light.m4a') },
  { id: 'sleepy-snow', title: 'Sleepy snow', kind: 'piano', file: require('../../assets/sounds/sleepy-snow.m4a') },
  { id: 'rainy-window', title: 'Rainy window', kind: 'piano', file: require('../../assets/sounds/rainy-window.m4a') },
  { id: 'night-study', title: 'Night study', kind: 'lofi', file: require('../../assets/sounds/night-study.m4a') },
  { id: 'warm-tea', title: 'Warm tea', kind: 'lofi', file: require('../../assets/sounds/warm-tea.m4a') },
  { id: 'cat-nap', title: 'Cat nap', kind: 'lofi', file: require('../../assets/sounds/cat-nap.m4a') },
  // Fast swing, for when you need energy.
  { id: 'quick-steps', title: 'Quick steps', kind: 'jazz', file: require('../../assets/sounds/quick-steps.m4a') },
  { id: 'busy-bee', title: 'Busy bee', kind: 'jazz', file: require('../../assets/sounds/busy-bee.m4a') },
  // Real performances, given to the public domain by Musopen (see assets/sounds/README.md).
  { id: 'figaro', title: 'Figaro overture', kind: 'mozart', file: require('../../assets/sounds/figaro-overture.m4a') },
  { id: 'magic-flute', title: 'Magic Flute', kind: 'mozart', file: require('../../assets/sounds/magic-flute-overture.m4a') },
  { id: 'quartet-19', title: 'Quartet No. 19', kind: 'mozart', file: require('../../assets/sounds/quartet-19-finale.m4a') },
  { id: 'symphony-40', title: 'Symphony No. 40', kind: 'mozart', file: require('../../assets/sounds/symphony-40.m4a') },
  { id: 'brown-noise', title: 'Brown noise', kind: 'noise', file: require('../../assets/sounds/brown-noise.wav') },
];

export const trackById = (id: string | null | undefined) => TRACKS.find((t) => t.id === id) ?? TRACKS[0];
