// The apps that pull you away, chosen by you. Saved on this device only.
// We cannot block other apps from here: the list is for Mochi's reminder and the phone's own blocker.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export const SUGGESTED_APPS = ['Instagram', 'TikTok', 'YouTube', 'Snapchat', 'WhatsApp', 'Facebook', 'X', 'Netflix', 'Games'];
export const MAX_APP_NAME = 24;

type Distractions = {
  apps: string[];
  /** "Remind me if I leave": a notification when you leave the app during focus. */
  leaveReminder: boolean;
  setLeaveReminder: (on: boolean) => void;
  add: (name: string) => void;
  remove: (name: string) => void;
  clear: () => void;
};

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export const useDistractions = create<Distractions>()(
  persist(
    (set) => ({
      apps: [],
      leaveReminder: false,
      setLeaveReminder: (leaveReminder) => set({ leaveReminder }),
      add: (raw) => {
        const typed = raw.trim().slice(0, MAX_APP_NAME);
        if (!typed) return;
        const name = SUGGESTED_APPS.find((a) => same(a, typed)) ?? typed;
        set((s) => (s.apps.some((a) => same(a, name)) ? s : { apps: [...s.apps, name] }));
      },
      remove: (name) => set((s) => ({ apps: s.apps.filter((a) => a !== name) })),
      clear: () => set({ apps: [], leaveReminder: false }),
    }),
    { name: 'adhd-planner/distractions', storage: createJSONStorage(() => AsyncStorage), partialize: ({ apps, leaveReminder }) => ({ apps, leaveReminder }) },
  ),
);

/** "Instagram", "Instagram and TikTok", "Instagram, TikTok and 2 more" */
export function listApps(apps: string[]): string {
  if (apps.length <= 1) return apps[0] ?? '';
  if (apps.length === 2) return `${apps[0]} and ${apps[1]}`;
  return `${apps[0]}, ${apps[1]} and ${apps.length - 2} more`;
}
