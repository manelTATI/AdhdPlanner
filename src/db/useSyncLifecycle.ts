// Keeps login and sync in step:
//  - signed in  → connect PowerSync (start syncing this user's tasks)
//  - signed out → disconnect and wipe the local database (so the next user sees nothing)
import * as Linking from 'expo-linking';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { createSessionFromUrl } from '@/lib/authLinks';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/store/auth';

import { authenticator, powerSyncEndpoint, upload } from './connector';
import { db } from './powersync';

export function useSyncLifecycle() {
  const setSession = useAuth((s) => s.setSession);
  const userId = useAuth((s) => s.session?.user.id ?? null);
  const ready = useAuth((s) => s.ready);

  // Phone: when the app is opened from a magic link, sign in with the link's tokens.
  // (Web does this itself via detectSessionInUrl.)
  const incomingUrl = Linking.useLinkingURL();
  useEffect(() => {
    if (Platform.OS !== 'web' && incomingUrl) createSessionFromUrl(incomingUrl);
  }, [incomingUrl]);

  // Listen to Supabase login changes (also fires once at start with the saved login).
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSession(session));
    return () => data.subscription.unsubscribe();
  }, [setSession]);

  // Connect / disconnect when the signed-in user changes.
  useEffect(() => {
    if (!ready) return;
    if (userId) {
      db.connect({ powerSyncEndpoint, authenticator, upload }).catch((e) =>
        console.error('[sync] connect failed', e),
      );
    } else {
      db.disconnectAndClear().catch((e) => console.error('[sync] clear failed', e));
    }
  }, [ready, userId]);
}
