import '@/lib/polyfills'; // must stay first

import { Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, useFonts } from '@expo-google-fonts/nunito';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ComponentType } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { useFocusHydrated } from '@/data/focus';
import { useStoreHydrated } from '@/data/store';
import { SYNC_ENABLED } from '@/lib/config';
import { colors, PHONE_WIDTH } from '@/theme';

function LocalRoot() {
  const [fontsLoaded] = useFonts({ Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold });
  const storeReady = useStoreHydrated();
  const focusReady = useFocusHydrated();

  const ready = fontsLoaded && storeReady && focusReady;

  return (
    // On web, the app sits in a phone-wide column on a darker page, like the design.
    <View style={styles.page}>
      <View style={styles.phone}>
        {ready && (
          <>
            <StatusBar style="light" />
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="add-task" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
              <Stack.Screen name="welcome-guide" options={{ animation: 'fade' }} />
              <Stack.Screen name="welcome-back" options={{ animation: 'fade' }} />
            </Stack>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Platform.OS === 'web' ? colors.pageWeb : colors.bg },
  phone: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? PHONE_WIDTH : undefined,
    alignSelf: 'center',
    backgroundColor: colors.bg,
    overflow: 'hidden',
  },
});

// Sync is paused: the Phase 0 sign-in + PowerSync root is only loaded when switched on,
// so its Supabase/PowerSync code never runs in local mode.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy load keeps sync code out of local mode
const Root: ComponentType = SYNC_ENABLED ? require('@/sync/SyncRoot').default : LocalRoot;
export default Root;
