// Login links on the phone (for example the "reset password" email from Supabase).
// The link opens the app carrying the login tokens after "#". We read them and start the session.
import { supabase } from './supabase';

/** If `url` is a login link, sign in with its tokens. */
export async function createSessionFromUrl(url: string): Promise<void> {
  const fragment = url.split('#')[1];
  if (!fragment || !supabase) return;
  const params = new URLSearchParams(fragment);

  const errorDescription = params.get('error_description');
  if (errorDescription) {
    console.warn('[auth] login link error:', errorDescription);
    return;
  }

  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');
  if (!access_token || !refresh_token) return;

  const { error } = await supabase.auth.setSession({ access_token, refresh_token });
  if (error) console.warn('[auth] could not start session from link:', error.message);
}
