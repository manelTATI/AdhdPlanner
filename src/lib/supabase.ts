// Supabase client, or null when .env has no keys yet (the app then stays local-only).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { env, syncConfigured } from './env';

const isWeb = Platform.OS === 'web';

export const supabase: SupabaseClient | null = syncConfigured
  ? createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: {
        // Phone: keep the login in AsyncStorage. Web: default (localStorage).
        storage: isWeb ? undefined : AsyncStorage,
        persistSession: true,
        autoRefreshToken: true,
        // Web: read the login tokens from a login link (like "reset password") when you click it.
        detectSessionInUrl: isWeb,
      },
    })
  : null;

/**
 * Web: the login as saved in the browser, read at once. Supabase itself first renews an old login over the internet,
 * and the app should not wait for that to open (or log you out when you are offline).
 */
export function savedSession(): Session | null {
  if (!supabase || !isWeb || typeof localStorage === 'undefined') return null;
  try {
    const key = `sb-${new URL(env.supabaseUrl).hostname.split('.')[0]}-auth-token`; // Supabase's own name for it
    const s = JSON.parse(localStorage.getItem(key) ?? 'null') as Session | null;
    return s?.access_token && s.refresh_token && s.user?.id ? s : null;
  } catch {
    return null;
  }
}

// Phone: only refresh the login token while the app is on screen.
if (supabase && !isWeb) {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
