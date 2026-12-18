// Phone sign-in via magic link.
// The email link goes Supabase → back into the app (exp://… in Expo Go, adhdplanner://… in a real build),
// carrying the login tokens after "#". We read them and start the session.
import * as Linking from 'expo-linking';

import { Platform } from 'react-native';

import { supabase } from './supabase';

/** Where the magic link sends you back to: this web page, or the app on the phone. */
export function magicLinkRedirectUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.origin;
  return Linking.createURL('/');
}

/** If `url` is a magic-link return URL, sign in with its tokens. */
export async function createSessionFromUrl(url: string): Promise<void> {
  const fragment = url.split('#')[1];
  if (!fragment || !supabase) return;
  const params = new URLSearchParams(fragment);

  const errorDescription = params.get('error_description');
  if (errorDescription) {
    console.warn('[auth] magic link error:', errorDescription);
    return;
  }

  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');
  if (!access_token || !refresh_token) return;

  const { error } = await supabase.auth.setSession({ access_token, refresh_token });
  if (error) console.warn('[auth] could not start session from link:', error.message);
}
