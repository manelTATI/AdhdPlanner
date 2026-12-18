// Full-screen forest gradient + backdrop with safe-area padding. Wrap every screen in it.
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ForestBackdrop } from '@/components/ui/ForestBackdrop';
import { tokens } from '@/theme/tokens';

export function ForestScreen({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient colors={[tokens.bgTop, tokens.bgBottom]} locations={[0, 0.75]} style={styles.fill}>
      <ForestBackdrop />
      <View style={[styles.content, { paddingTop: insets.top + tokens.space }]}>{children}</View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // maxWidth keeps it phone-shaped on a wide browser window.
  content: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: tokens.space },
});
