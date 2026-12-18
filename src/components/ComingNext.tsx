// Stand-in for a Phase 1 screen that has not been built yet.
import { StyleSheet, Text, View } from 'react-native';

import { MochiAvatar } from '@/components/MochiAvatar';
import { Screen } from '@/components/ui';
import { colors, font } from '@/theme';

export function ComingNext({ title }: { title: string }) {
  return (
    <Screen contentStyle={styles.content}>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.center}>
        <MochiAvatar size={64} />
        <Text style={styles.text}>This screen is being built next 🌱</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 18 },
  title: { fontFamily: font[800], fontSize: 26, color: colors.text },
  center: { alignItems: 'center', gap: 12, marginTop: 60 },
  text: { fontFamily: font[700], fontSize: 16, color: colors.textSoft },
});
