// Same header on every screen: small label, big title, one calm line under it.
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { tokens } from '@/theme/tokens';

type Props = { eyebrow: string; title: string; subtitle: string; right?: ReactNode };

export function ScreenHeader({ eyebrow, title, subtitle, right }: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.eyebrow}>{eyebrow}</Text>
      <View style={styles.row}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {right}
      </View>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: tokens.space },
  eyebrow: {
    fontFamily: tokens.font.bold,
    fontSize: 13,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: tokens.glow,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 2 },
  title: { fontFamily: tokens.font.black, fontSize: 34, color: tokens.text, flexShrink: 1 },
  subtitle: { fontFamily: tokens.font.regular, fontSize: 16, color: tokens.muted, marginTop: 4 },
});
