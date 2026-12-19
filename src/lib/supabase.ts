// Supabase client, or null when .env has no keys yet (the app then stays local-only).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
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

// Phone: only refresh the login token while the app is on screen.
if (supabase && !isWeb) {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
