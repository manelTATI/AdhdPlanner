import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { tokens } from '@/theme/tokens';

export function GlassCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: tokens.glass,
    borderColor: tokens.glassBorder,
    borderTopColor: tokens.glassHighlight,
    borderWidth: 1,
    boxShadow: tokens.cardShadow,
    borderRadius: tokens.radius,
    padding: tokens.space,
  },
});
