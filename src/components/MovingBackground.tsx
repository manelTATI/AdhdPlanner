// The soft moving layer behind every dark screen: 3 glowing spheres that float,
// 3 rising sparks and two swaying hills. Not touchable, hidden from screen readers.
// With "Reduce motion" on, nothing moves.
//
// These are CSS-style animations: the browser or phone runs them by itself, without our code working on
// every frame. They pause on screens you are not looking at (tabs stay alive in the background).
import { useIsFocused } from 'expo-router';
import { memo, useId } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { colors } from '@/theme';

/** There and back forever (one way takes `ms`), unless reduce motion is on. */
function useLoop(frames: { from: ViewStyle; to: ViewStyle }, ms: number, delay = 0) {
  const reduceMotion = useReducedMotion();
  const focused = useIsFocused();
  if (reduceMotion) return frames.from;
  return {
    animationName: frames,
    animationDuration: ms,
    animationDelay: delay,
    animationIterationCount: 'infinite',
    animationDirection: 'alternate',
    animationTimingFunction: 'ease-in-out',
    animationPlayState: focused ? 'running' : 'paused',
  } as const;
}

const FLOAT = {
  from: { transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] },
  to: { transform: [{ translateX: 28 }, { translateY: -46 }, { scale: 1.15 }] },
};
const RISE = { from: { opacity: 1, transform: [{ translateY: 0 }] }, to: { opacity: 0.3, transform: [{ translateY: -60 }] } };
const SWAY = { from: { transform: [{ translateX: -18 }] }, to: { transform: [{ translateX: 18 }] } };

const SPHERE_COOL = ['rgba(170,240,180,0.55)', 'rgba(60,140,95,0.28)'] as const;
const SPHERE_WARM = ['rgba(255,225,140,0.5)', 'rgba(245,200,76,0.14)'] as const;

function Sphere({ size, pos, stops, ms }: { size: number; pos: ViewStyle; stops: readonly [string, string]; ms: number }) {
  // Gradient ids are page-wide on web, so each sphere on each screen needs its own.
  const id = `sphere${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const style = useLoop(FLOAT, ms);
  return (
    <Animated.View style={[{ position: 'absolute', width: size, height: size }, pos, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={id} cx="30%" cy="28%" fx="30%" fy="28%" r="100%">
            <Stop offset="0" stopColor={stops[0]} />
            <Stop offset="0.45" stopColor={stops[1]} />
            <Stop offset="0.7" stopColor={stops[1]} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

function Spark({ left, top, delay }: { left: number; top: number; delay: number }) {
  const style = useLoop(RISE, 3500, delay);
  return <Animated.View style={[styles.spark, { left, top }, style]} />;
}

function Hills() {
  const style = useLoop(SWAY, 4500);
  return (
    <Animated.View style={[styles.hills, style]}>
      <Svg width="100%" height={170} viewBox="0 0 430 160" preserveAspectRatio="none">
        <Path d="M0 90 C80 40 160 50 230 80 S360 60 430 70 V160 H0z" fill="#143628" />
        <Path d="M0 120 C90 90 170 100 250 115 S380 95 430 105 V160 H0z" fill={colors.bgDeep} />
      </Svg>
    </Animated.View>
  );
}

export const MovingBackground = memo(function MovingBackground() {
  return (
    <View style={styles.layer} pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants">
      <Sphere size={300} pos={{ left: -90, top: 40 }} stops={SPHERE_COOL} ms={13000} />
      <Sphere size={220} pos={{ right: -70, top: 300 }} stops={SPHERE_WARM} ms={17000} />
      <Sphere size={180} pos={{ left: 120, top: 520 }} stops={SPHERE_COOL} ms={13000} />
      <Spark left={60} top={420} delay={0} />
      <Spark left={300} top={200} delay={2300} />
      <Spark left={200} top={640} delay={4600} />
      <Hills />
    </View>
  );
});

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, overflow: 'hidden', backgroundColor: colors.bg },
  spark: {
    position: 'absolute',
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.yellow,
    boxShadow: `0px 0px 8px 2px ${colors.yellow}`,
  },
  // Wider than the screen so the sway never shows an edge.
  hills: { position: 'absolute', bottom: 0, left: -20, right: -20, height: 170 },
});
