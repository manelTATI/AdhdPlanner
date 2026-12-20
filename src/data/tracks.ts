// The mini player's playlist. To add a track: drop the file in assets/sounds/ and add one line here.
// Only use sounds you have a licence for (see assets/sounds/README.md).
import type { AudioSource } from 'expo-audio';

/** Which Focus chip plays this track. ('rain' is all nature sounds.) */
export type TrackKind = 'rain' | 'piano' | 'lofi' | 'noise';
/** The order in the sound list. */
export const KINDS: TrackKind[] = ['piano', 'lofi', 'rain', 'noise'];
export const KIND_LABEL: Record<TrackKind, string> = { piano: 'Piano', lofi: 'Lofi', rain: 'Nature', noise: 'Noise' };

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
  { id: 'brown-noise', title: 'Brown noise', kind: 'noise', file: require('../../assets/sounds/brown-noise.wav') },
];

export const trackById = (id: string | null | undefined) => TRACKS.find((t) => t.id === id) ?? TRACKS[0];
