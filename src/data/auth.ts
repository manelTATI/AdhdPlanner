// Who is logged in. Supabase keeps the login on the device, so the app opens logged in, even offline.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { savedSession, supabase } from '@/lib/supabase';

import { useDistractions } from './distractions';
import { useStore } from './store';
import { stopSync, syncNow } from './sync';

type Auth = {
  session: Session | null;
  /** False until the saved login has been read (avoids flashing the login screen). */
  ready: boolean;
  /** "Continue without an account": everything stays on this device. */
  localOnly: boolean;
  setLocalOnly: (localOnly: boolean) => void;
  /** Someone has logged in on this device before, so the login page opens on "I have an account". */
  hadAccount: boolean;
};

export const useAuth = create<Auth>()(
  persist(
    (set) => ({
      session: savedSession(),
      ready: supabase == null || savedSession() !== null, // no keys in .env: nothing to wait for
      localOnly: false,
      hadAccount: false,
      setLocalOnly: (localOnly) => set({ localOnly }),
    }),
    {
      name: 'adhd-planner/auth',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ localOnly, hadAccount }) => ({ localOnly, hadAccount }),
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
    // Still saved but not renewed (offline): you stay logged in. A login that really ended is no longer saved.
    .then(({ data }) => useAuth.setState({ session: data.session ?? savedSession(), ready: true }))
    .catch(() => useAuth.setState({ ready: true }));
  sb.auth.onAuthStateChange((event, renewed) => {
    const session = renewed ?? (event === 'INITIAL_SESSION' ? savedSession() : null);
    useAuth.setState({ session, ready: true, ...(session ? { localOnly: false, hadAccount: true } : {}) });
  });
}

/** Supabase asks for at least this many characters. */
export const MIN_PASSWORD = 6;

/** What to tell the user when an account step did not work. Never blames them. */
function gentleMessage(error: { code?: string; status?: number; name?: string }): string {
  switch (error.code) {
    case 'invalid_credentials':
      return "That email and password don't match. Check both, or tap \"I'm new\" if you don't have an account yet.";
    case 'user_already_exists':
    case 'email_exists':
      return 'You already have an account with this email 🌱 Type its password to log in.';
    case 'weak_password':
      return `Let's make the password a little longer: ${MIN_PASSWORD} characters or more.`;
    case 'email_address_invalid':
    case 'validation_failed':
      return "This email doesn't seem to work. Could you check the spelling?";
    case 'email_not_confirmed':
      return 'This account still needs to be confirmed. Check your email for a link.';
    case 'otp_expired':
      return "That code didn't work, or it is too old. Check it, or send a new one.";
    case 'email_address_not_authorized': // no email sender set up in Supabase yet
      return "I can't send emails yet. If you are still logged in on another device, choose a new password there, in Settings.";
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'Lots of tries just now. Take a short break, then try again.';
  }
  if (error.name === 'AuthRetryableFetchError') return "I can't reach the internet right now. Try again in a moment?";
  return "Hmm, that didn't work. Try again in a moment?";
}

const NO_SYNC = "Accounts aren't set up in this version yet.";

/** Log in. Returns null when it worked, or a gentle message to show. */
export async function logIn(email: string, password: string): Promise<string | null> {
  if (!supabase) return NO_SYNC;
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  return error ? gentleMessage(error) : null;
}

/**
 * Create an account and log in. `message` is null when it worked, or a gentle message to show.
 * `exists`: this email already has an account, with another password.
 */
export async function createAccount(email: string, password: string): Promise<{ message: string | null; exists?: boolean }> {
  if (!supabase) return { message: NO_SYNC };
  const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
  if (error?.code === 'user_already_exists' || error?.code === 'email_exists') {
    // Same email and the right password: they just want to get in.
    const again = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    return again.error ? { message: gentleMessage(error), exists: true } : { message: null };
  }
  if (error) return { message: gentleMessage(error) };
  // No session: Supabase still has "Confirm email" turned on.
  return { message: data.session ? null : gentleMessage({ code: 'email_not_confirmed' }) };
}

/** "Forgot my password": email a code. Returns null when it was sent, or a gentle message to show. */
export async function sendResetCode(email: string): Promise<string | null> {
  if (!supabase) return NO_SYNC;
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
  return error ? gentleMessage(error) : null;
}

/** Check the code from the email. When it is right you are logged in, and can choose a new password. */
export async function checkResetCode(email: string, code: string): Promise<string | null> {
  if (!supabase) return NO_SYNC;
  const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code, type: 'recovery' });
  return error ? gentleMessage(error) : null;
}

/** Choose a (new) password while logged in. Returns null when it worked, or a gentle message to show. */
export async function choosePassword(password: string): Promise<string | null> {
  if (!supabase) return NO_SYNC;
  const { error } = await supabase.auth.updateUser({ password });
  if (error?.code === 'same_password') return null; // already your password: nothing to fix
  return error ? gentleMessage(error) : null;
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
  useDistractions.getState().clear();
  useAuth.setState({ session: null, localOnly: false });
}
