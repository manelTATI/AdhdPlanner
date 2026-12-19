// The mini player's playlist. To add a track: drop the file in assets/sounds/ and add one line here.
// Only use sounds you have a licence for (see assets/sounds/README.md).
import type { AudioSource } from 'expo-audio';

/** Which Focus chip plays this track: Rain, Lofi or Noise. */
export type TrackKind = 'rain' | 'lofi' | 'noise';

export type Track = { id: string; title: string; kind: TrackKind; file: AudioSource };

/** Rename this once real lofi tracks are added. */
export const PLAYLIST_NAME = 'Calm sounds';

export const TRACKS: Track[] = [
  { id: 'rain', title: 'Soft rain', kind: 'rain', file: require('../../assets/sounds/rain.wav') },
  // A calm stand-in for the Lofi chip until there are real lofi tracks.
  { id: 'forest', title: 'Quiet forest', kind: 'lofi', file: require('../../assets/sounds/forest.wav') },
  { id: 'brown-noise', title: 'Brown noise', kind: 'noise', file: require('../../assets/sounds/brown-noise.wav') },
];

export const trackById = (id: string | null | undefined) => TRACKS.find((t) => t.id === id) ?? TRACKS[0];
