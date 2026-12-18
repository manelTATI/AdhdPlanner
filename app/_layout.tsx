import '@/lib/polyfills'; // must stay first

import { Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, useFonts } from '@expo-google-fonts/nunito';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ComponentType } from 'react';
import { View } from 'react-native';

import { useFocusHydrated } from '@/data/focus';
import { useTasksHydrated } from '@/data/tasks';
import { SYNC_ENABLED } from '@/lib/config';
import { tokens } from '@/theme/tokens';

function LocalRoot() {
  const [fontsLoaded] = useFonts({ Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold });
  const tasksReady = useTasksHydrated();
  const focusReady = useFocusHydrated();
  const hydrated = tasksReady && focusReady;

  if (!fontsLoaded || !hydrated) return <View style={{ flex: 1, backgroundColor: tokens.bgBottom }} />;

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: tokens.bgBottom } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(tabs)" />
      </Stack>
    </>
  );
}

// Sync is paused: the Phase 0 sign-in + PowerSync root is only loaded when switched on,
// so its Supabase/PowerSync code never runs in local mode.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy load keeps sync code out of local mode
const Root: ComponentType = SYNC_ENABLED ? require('@/sync/SyncRoot').default : LocalRoot;
export default Root;
