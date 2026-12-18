// The forest behind every screen: warm light through the canopy (top right),
// two pine ridges along the bottom and a few fireflies that slowly pulse.
// Purely decorative: hidden from screen readers and ignores touches.
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { tokens } from '@/theme/tokens';

/** Small seeded random so the trees look the same on every render and device. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** A row of pine trees as one SVG path, sized in pixels to the screen width (180 tall). */
function ridgePath(seed: number, width: number, baseY: number, minH: number, maxH: number) {
  const rand = seeded(seed);
  let d = `M0 180 L0 ${baseY}`;
  for (let x = -10; x < width + 10; x += 14 + rand() * 18) {
    const h = minH + rand() * (maxH - minH);
    const w = h * 0.42;
    const top = baseY - h;
    // Two tiers make it read as a pine rather than a plain triangle.
    d += ` L${x - w / 2} ${baseY} L${x - w * 0.22} ${top + h * 0.45} L${x - w * 0.34} ${top + h * 0.45}`;
    d += ` L${x} ${top} L${x + w * 0.34} ${top + h * 0.45} L${x + w * 0.22} ${top + h * 0.45} L${x + w / 2} ${baseY}`;
  }
  return `${d} L${width} ${baseY} L${width} 180 Z`;
}

const FIREFLIES = [
  { left: '12%', bottom: 150, delay: 0 },
  { left: '78%', bottom: 190, delay: 1400 },
  { left: '46%', bottom: 120, delay: 2600 },
  { left: '88%', bottom: 300, delay: 800 },
  { left: '24%', bottom: 260, delay: 3400 },
] as const;

function Firefly({ left, bottom, delay }: (typeof FIREFLIES)[number]) {
  const reduceMotion = useReducedMotion();
  const glow = useSharedValue(0.5);

  useEffect(() => {
    if (reduceMotion) return;
    glow.value = withDelay(
      delay,
      withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true),
    );
  }, [delay, glow, reduceMotion]);

  const style = useAnimatedStyle(() => ({
    opacity: 0.15 + glow.value * 0.6,
    transform: [{ translateY: -glow.value * 6 }],
  }));

  return <Animated.View style={[styles.firefly, { left, bottom }, style]} />;
}

export function ForestBackdrop() {
  const [width, setWidth] = useState(0);
  const ridges = useMemo(
    () => (width ? { far: ridgePath(7, width, 150, 40, 80), near: ridgePath(31, width, 172, 30, 64) } : null),
    [width],
  );

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants">
      <Svg style={styles.sun} viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id="sun" cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={tokens.sunlight} stopOpacity={0.22} />
            <Stop offset="0.5" stopColor={tokens.sunlight} stopOpacity={0.06} />
            <Stop offset="1" stopColor={tokens.sunlight} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx="50" cy="50" r="50" fill="url(#sun)" />
      </Svg>

      <View style={styles.ridges} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
        {ridges && (
          <Svg width={width} height={180}>
            <Path d={ridges.far} fill={tokens.ridgeFar} opacity={0.7} />
            <Path d={ridges.near} fill={tokens.ridgeNear} />
          </Svg>
        )}
      </View>

      {FIREFLIES.map((f, i) => (
        <Firefly key={i} {...f} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  sun: { position: 'absolute', top: -160, right: -140, width: 460, height: 460 },
  ridges: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 180 },
  firefly: {
    position: 'absolute',
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: tokens.firefly,
    boxShadow: `0px 0px 10px 3px ${tokens.firefly}`,
  },
});
