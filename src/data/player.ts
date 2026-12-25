// The lofi mini player: one audio player for the whole app, so the sound keeps going across tabs.
// It remembers the last track and volume, and never starts by itself: the player is only
// created the first time you press play.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer, type AudioStatus } from 'expo-audio';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { PLAYLIST_NAME, TRACKS, trackById, type Track, type TrackKind } from '@/data/tracks';

type PlayerState = {
  trackId: string;
  /** 0..1 */
  volume: number;
  /** Not saved: what the sound is doing right now. */
  playing: boolean;
  /** Not saved: how far the track has played, 0..1. */
  progress: number;
  /** Not saved: why the phone refused to play, if it did. */
  error: string | null;

  play: () => void;
  pause: () => void;
  toggle: () => void;
  next: () => void;
  /** The Focus chips: play the first track of this kind (keeps the current one if it matches). */
  playKind: (kind: TrackKind) => void;
  /** The sound list: play exactly this track. */
  playTrack: (id: string) => void;
  setVolume: (volume: number) => void;
};

let player: AudioPlayer | null = null;
let loadedId: string | null = null;
/** Pressed play and the sound is still loading: show it as playing already. */
let wantPlay = false;

function onStatus(status: AudioStatus) {
  if (status.playing || status.isLoaded || status.error) wantPlay = false;
  usePlayer.setState({
    error: status.playing ? null : (status.error ?? usePlayer.getState().error),
    playing: status.playing || wantPlay,
    progress: status.duration > 0 ? Math.min(1, status.currentTime / status.duration) : 0,
  });
}

function load(track: Track) {
  const volume = usePlayer.getState().volume;
  if (!player) {
    // Keep playing when the phone is locked or on silent. 'doNotMix' means a phone call
    // pauses it, and the lock screen shows the track.
    setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' }).catch(() => {});
    player = createAudioPlayer(track.file, { updateInterval: 500 });
    player.addListener('playbackStatusUpdate', onStatus);
  } else if (loadedId !== track.id) {
    player.replace(track.file);
  }
  loadedId = track.id;
  player.loop = true; // calm sounds loop; "next" changes the sound
  player.volume = volume;
  return player;
}

/** While the Focus timer runs, the lock screen shows the time instead of the track name. */
let timerText: { title: string; artist: string } | null = null;
const lockScreenText = (track: Track) => (timerText ? { title: timerText.title, artist: `${timerText.artist} · ${track.title}` } : { title: track.title, artist: PLAYLIST_NAME });

export function setTimerOnLockScreen(text: { title: string; artist: string } | null) {
  if (text?.title === timerText?.title && text?.artist === timerText?.artist) return;
  timerText = text;
  if (!player || !usePlayer.getState().playing) return;
  try {
    player.updateLockScreenMetadata(lockScreenText(trackById(usePlayer.getState().trackId)));
  } catch {
    // Not available here: the timer still works.
  }
}

function showOnLockScreen(p: AudioPlayer, track: Track) {
  try {
    p.setActiveForLockScreen(true, lockScreenText(track));
  } catch {
    // Not available here (web, some Expo Go versions): playing still works.
  }
}

export const usePlayer = create<PlayerState>()(
  persist(
    (set, get) => ({
      trackId: TRACKS[0].id,
      volume: 0.7,
      playing: false,
      progress: 0,
      error: null,

      play: () => {
        const track = trackById(get().trackId);
        try {
          const p = load(track);
          wantPlay = true;
          p.play();
          showOnLockScreen(p, track);
          set({ playing: true, error: null });
        } catch (e) {
          wantPlay = false;
          set({ playing: false, error: e instanceof Error ? e.message : String(e) });
        }
      },
      pause: () => {
        wantPlay = false;
        player?.pause();
        set({ playing: false });
      },
      toggle: () => (get().playing ? get().pause() : get().play()),
      next: () => {
        const i = TRACKS.findIndex((t) => t.id === get().trackId);
        set({ trackId: TRACKS[(i + 1) % TRACKS.length].id, progress: 0 });
        if (get().playing) get().play();
      },
      playKind: (kind) => {
        const current = trackById(get().trackId);
        const track = current.kind === kind ? current : TRACKS.find((t) => t.kind === kind);
        if (!track) return;
        if (track.id !== current.id) set({ trackId: track.id, progress: 0 });
        get().play();
      },
      playTrack: (id) => {
        if (id !== get().trackId) set({ trackId: trackById(id).id, progress: 0 });
        get().play();
      },
      setVolume: (volume) => {
        const v = Math.round(Math.max(0, Math.min(1, volume)) * 10) / 10;
        if (player) player.volume = v;
        set({ volume: v });
      },
    }),
    {
      name: 'adhd-planner/player',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ trackId: s.trackId, volume: s.volume }),
      // A track that was removed from tracks.ts falls back to the first one.
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<PlayerState>;
        return { ...current, trackId: trackById(s.trackId).id, volume: typeof s.volume === 'number' ? s.volume : current.volume };
      },
    },
  ),
);
