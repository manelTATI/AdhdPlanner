// Who is logged in. Supabase keeps the login on the device, so the app opens logged in, even offline.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { supabase } from '@/lib/supabase';

import { useStore } from './store';
import { stopSync, syncNow } from './sync';

type Auth = {
  session: Session | null;
  /** False until the saved login has been read (avoids flashing the login screen). */
  ready: boolean;
  /** "Continue without an account": everything stays on this device. */
  localOnly: boolean;
  setLocalOnly: (localOnly: boolean) => void;
};

export const useAuth = create<Auth>()(
  persist(
    (set) => ({
      session: null,
      ready: supabase == null, // no keys in .env: nothing to wait for
      localOnly: false,
      setLocalOnly: (localOnly) => set({ localOnly }),
    }),
    {
      name: 'adhd-planner/auth',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ localOnly }) => ({ localOnly }),
    },
  ),
);

let started = false;
/** Read the saved login and follow log in / log out. Call once at app start. */
export function startAuth() {
  const sb = supabase;
  if (started || !sb) return;
  started = true;
  sb.auth
    .getSession()
    .then(({ data }) => useAuth.setState({ session: data.session, ready: true }))
    .catch(() => useAuth.setState({ ready: true }));
  sb.auth.onAuthStateChange((_event, session) => {
    useAuth.setState({ session, ready: true, ...(session ? { localOnly: false } : {}) });
  });
}

/** Send the magic link. Returns false if it did not work (offline, too many tries…). */
export async function sendMagicLink(email: string, redirectTo: string): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirectTo } });
  if (error && __DEV__) console.log('[auth] magic link:', error.message);
  return !error;
}

/** True when some changes have not reached your account yet (offline). */
export async function hasUnsyncedChanges() {
  if (Object.keys(useStore.getState().dirty).length === 0 && !useStore.getState().avatarPending) return false;
  await syncNow();
  return Object.keys(useStore.getState().dirty).length > 0 || useStore.getState().avatarPending;
}

/** Log out: stop syncing and empty this device (your data stays in your account). */
export async function logOut() {
  stopSync();
  await supabase?.auth.signOut({ scope: 'local' });
  useStore.getState().resetLocal(null);
  useAuth.setState({ session: null, localOnly: false });
}
