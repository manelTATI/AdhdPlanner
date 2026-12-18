// "primary" = white pill with forest-green text. "soft" = dark green pill.
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { tokens } from '@/theme/tokens';

type Props = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'soft';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

export function Button({ title, onPress, variant = 'primary', disabled, style, accessibilityLabel }: Props) {
  const primary = variant === 'primary';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      style={({ pressed }) => [
        styles.base,
        primary ? { backgroundColor: tokens.primaryBg } : styles.soft,
        pressed && !disabled && styles.pressed,
        disabled && { opacity: 0.4 },
        style,
      ]}
    >
      <Text style={[styles.label, { color: primary ? tokens.primaryText : tokens.text }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: 999, paddingVertical: 12, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  soft: { backgroundColor: tokens.softButton, borderWidth: 1, borderColor: tokens.glassBorder },
  // A small squash on press so taps feel physical.
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  label: { fontFamily: tokens.font.bold, fontSize: 16 },
});
