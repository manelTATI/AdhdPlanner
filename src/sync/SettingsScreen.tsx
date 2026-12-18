import { Button, StyleSheet, Text, View } from 'react-native';

import { isExpoGo } from '@/db/powersync';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/store/auth';
import { theme } from '@/sync/legacyTheme';

export default function SettingsScreen() {
  const email = useAuth((s) => s.session?.user.email);

  return (
    <View style={styles.screen}>
      <Text>Signed in as {email}</Text>
      {isExpoGo ? (
        <Text style={styles.muted}>Expo Go mode: tasks on this phone are kept in memory until the app closes.</Text>
      ) : null}
      {/* Sign-out also wipes this device's local copy (see useSyncLifecycle). */}
      <Button title="Sign out" onPress={() => supabase.auth.signOut()} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: theme.space, gap: theme.space },
  muted: { color: theme.muted },
});
