// Small shared building blocks: Card, ProgressBar, buttons, Chip, Screen, Sheet.
import type { ReactNode, Ref } from 'react';
import { useEffect } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MovingBackground } from '@/components/MovingBackground';
import { colors, font, PHONE_WIDTH, radius, space } from '@/theme';

export function Card({ children, big, style }: { children: ReactNode; big?: boolean; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, big && styles.bigCard, style]}>{children}</View>;
}

/** Rounded bar; the fill animates over 0.3 s. Day bar: 12 px yellow. Step bar: 8 px green. */
export function ProgressBar({ value, kind, height: h, style }: { value: number; kind: 'day' | 'step'; height?: number; style?: StyleProp<ViewStyle> }) {
  const p = useSharedValue(value);
  useEffect(() => {
    p.value = withTiming(Math.max(0, Math.min(1, value)), { duration: 300 });
  }, [p, value]);
  const fill = useAnimatedStyle(() => ({ width: `${p.value * 100}%` }));
  const height = h ?? (kind === 'day' ? 12 : 8);
  return (
    <View
      style={[{ height, borderRadius: height / 2, backgroundColor: colors.bgDeep, overflow: 'hidden' }, style]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
    >
      <Animated.View style={[{ height, borderRadius: height / 2, backgroundColor: kind === 'day' ? colors.yellow : colors.green }, fill]} />
    </View>
  );
}

type ButtonProps = { title: string; onPress: () => void; disabled?: boolean; style?: StyleProp<ViewStyle>; accessibilityLabel?: string };

export function PrimaryButton({ title, onPress, disabled, style, accessibilityLabel }: ButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      style={({ pressed }) => [styles.primary, pressed && styles.pressed, disabled && styles.disabled, style]}
    >
      <Text style={styles.primaryText}>{title}</Text>
    </Pressable>
  );
}

export function SecondaryButton({ title, onPress, disabled, style, accessibilityLabel }: ButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      style={({ pressed }) => [styles.secondary, pressed && styles.pressed, disabled && styles.disabled, style]}
    >
      <Text style={styles.secondaryText}>{title}</Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, style }: { label: string; selected: boolean; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && styles.pressed, style]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

/** A dark screen with the moving background. Scrolls when `scroll` is set. */
export function Screen({
  children,
  scroll,
  scrollRef,
  contentStyle,
}: {
  children: ReactNode;
  scroll?: boolean;
  scrollRef?: Ref<ScrollViewInstance>;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  // Longhand paddings only: on web a `padding` shorthand here would beat a screen's own paddingBottom.
  const pad = [{ paddingTop: insets.top + space.screen, paddingHorizontal: space.screen, paddingBottom: space.screen }, contentStyle];
  return (
    <View style={styles.screen}>
      <MovingBackground />
      {scroll ? (
        <ScrollView ref={scrollRef} contentContainerStyle={pad} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, pad]}>{children}</View>
      )}
    </View>
  );
}

/** Bottom sheet. Kept phone-width on wide web windows. */
export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetWrap}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 24 }]}>
          <View style={styles.grabber} />
          {children}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: radius.card,
    padding: space.cardPad,
  },
  bigCard: { borderRadius: radius.bigCard, padding: 18 },
  primary: {
    height: 56,
    borderRadius: radius.button,
    backgroundColor: colors.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryText: { fontFamily: font[800], fontSize: 17, color: colors.bg },
  secondary: {
    height: 56,
    borderRadius: radius.button,
    borderWidth: 2,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryText: { fontFamily: font[700], fontSize: 16, color: colors.text },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.45 },
  chip: {
    minHeight: 44,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  chipSelected: { backgroundColor: colors.yellow, borderColor: colors.yellow },
  chipText: { fontFamily: font[700], fontSize: 14, color: colors.text },
  chipTextSelected: { fontFamily: font[800], color: colors.bg },
  screen: { flex: 1, backgroundColor: colors.bg },
  sheetWrap: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    width: '100%',
    maxWidth: PHONE_WIDTH,
    alignSelf: 'center',
    backgroundColor: colors.cardStrong,
    borderTopLeftRadius: radius.bigCard,
    borderTopRightRadius: radius.bigCard,
    padding: space.screen,
    gap: 12,
  },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.line, marginBottom: 4 },
});
