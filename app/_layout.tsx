import '@/lib/polyfills'; // must stay first

import { Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, useFonts } from '@expo-google-fonts/nunito';
import * as Linking from 'expo-linking';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useSyncExternalStore } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { startAuth, useAuth } from '@/data/auth';
import { useFocusHydrated } from '@/data/focus';
import { startFocusSounds } from '@/data/focusSounds';
import { startNudges } from '@/data/nudgeScheduler';
import { useStore, useStoreHydrated } from '@/data/store';
import { startSync, stopSync } from '@/data/sync';
import { createSessionFromUrl } from '@/lib/authLinks';
import { startLeaveReminder } from '@/lib/leaveReminder';
import { colors, PHONE_WIDTH } from '@/theme';

/** On web the fonts come from public/index.html, and nothing waits for them. */
const isWeb = Platform.OS === 'web';

startAuth();
void startNudges(); // plans Mochi's nudges once the saved data has loaded; never asks for permission
startFocusSounds(); // finishes the Focus round when the time is up, with a short sound
startLeaveReminder(); // "Remind me if I leave" (web only); does nothing until it is turned on

/** Sync runs while someone is logged in (after the saved data has loaded). */
function useSyncFollowsLogin(storeReady: boolean) {
  const userId = useAuth((s) => s.session?.user.id ?? null);
  useEffect(() => {
    if (!storeReady) return;
    if (userId) startSync(userId);
    else stopSync();
  }, [storeReady, userId]);

  // Phone: a login link opens the app with the login in the link. (The web page reads it itself.)
  const incomingUrl = Linking.useLinkingURL();
  useEffect(() => {
    if (Platform.OS !== 'web' && incomingUrl) void createSessionFromUrl(incomingUrl);
  }, [incomingUrl]);
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts(isWeb ? {} : { Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold });
  const storeReady = useStoreHydrated();
  const focusReady = useFocusHydrated();
  const authReady = useAuth((s) => s.ready);
  const authHydrated = useSyncExternalStore(useAuth.persist.onFinishHydration, useAuth.persist.hasHydrated);
  useSyncFollowsLogin(storeReady);
  useEffect(() => {
    if (storeReady) useStore.getState().clearOldDemo(); // examples saved by older versions
  }, [storeReady]);

  const ready = (isWeb || fontsLoaded) && storeReady && focusReady && authReady && authHydrated;

  useEffect(() => {
    if (ready && isWeb) document.getElementById('splash')?.remove(); // the picture in public/index.html
  }, [ready]);

  return (
    // On web, the app sits in a phone-wide column on a darker page, like the design.
    <View style={styles.page}>
      <View style={styles.phone}>
        {ready && (
          <>
            <StatusBar style="light" />
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="login" options={{ animation: 'fade' }} />
              <Stack.Screen name="settings" />
              <Stack.Screen name="add-task" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
              <Stack.Screen name="calendar-item" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
              <Stack.Screen name="reminder" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
              <Stack.Screen name="review-plan" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
              <Stack.Screen name="welcome-guide" options={{ animation: 'fade' }} />
              <Stack.Screen name="welcome-back" options={{ animation: 'fade' }} />
              <Stack.Screen name="pause" options={{ animation: 'fade' }} />
              <Stack.Screen name="yoga/[id]" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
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
