// A step with a checkbox that glows and buzzes when you tick it.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { stepTick } from '@/lib/feedback';
import { tokens } from '@/theme/tokens';

type Props = { title: string; done: boolean; onToggle: () => void; large?: boolean };

export function StepCheckbox({ title, done, onToggle, large }: Props) {
  const reduceMotion = useReducedMotion();
  const pop = useSharedValue(1);
  const glow = useSharedValue(0);

  function onPress() {
    if (!done) {
      stepTick();
      if (!reduceMotion) {
        pop.value = withSequence(withSpring(1.25, { damping: 6, stiffness: 400 }), withSpring(1));
        glow.value = withSequence(withTiming(1, { duration: 150 }), withTiming(0, { duration: 700 }));
      }
    }
    onToggle();
  }

  const boxStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value, transform: [{ scale: 1 + glow.value * 0.6 }] }));

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={title}
      hitSlop={8}
      style={styles.row}
    >
      <View>
        <Animated.View style={[styles.glow, glowStyle]} />
        <Animated.View style={[styles.box, large && styles.boxLarge, done && styles.boxDone, boxStyle]}>
          {done && <Text style={[styles.tick, large && styles.tickLarge]}>✓</Text>}
        </Animated.View>
      </View>
      <Text style={[styles.text, large && styles.textLarge, done && styles.textDone]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 36 },
  glow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 14,
    backgroundColor: tokens.glow,
    boxShadow: `0px 0px 14px 4px ${tokens.glow}`,
  },
  box: {
    width: 26,
    height: 26,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: tokens.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxLarge: { width: 32, height: 32, borderRadius: 11 },
  boxDone: { backgroundColor: tokens.glow, borderColor: tokens.glow },
  tick: { color: tokens.bgBottom, fontFamily: tokens.font.black, fontSize: 15 },
  tickLarge: { fontSize: 18 },
  text: { flex: 1, fontFamily: tokens.font.semibold, fontSize: 16, color: tokens.text },
  textLarge: { fontSize: 18 },
  textDone: { color: tokens.muted, textDecorationLine: 'line-through' },
});
