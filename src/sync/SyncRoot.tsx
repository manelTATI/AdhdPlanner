// Phase 0 root (sign-in + PowerSync). Paused: loaded by app/_layout.tsx only when SYNC_ENABLED.
// To re-enable: set SYNC_ENABLED, add an app/sign-in.tsx route that exports ./SignInScreen,
// and point the screens' data calls at src/db/queries/tasks.ts.
import { PowerSyncContext } from '@powersync/react';
import { Stack } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { db } from '@/db/powersync';
import { useSyncLifecycle } from '@/db/useSyncLifecycle';
import { useAuth } from '@/store/auth';

export default function SyncRoot() {
  useSyncLifecycle();
  const ready = useAuth((s) => s.ready);
  const signedIn = useAuth((s) => s.session !== null);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <PowerSyncContext.Provider value={db}>
      <Stack screenOptions={{ headerShown: false }}>
        {/* Only reachable when signed in. Otherwise Expo Router sends you to sign-in. */}
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(tabs)" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
      </Stack>
    </PowerSyncContext.Provider>
  );
}
