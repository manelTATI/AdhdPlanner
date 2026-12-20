// The green breathing ball (Relax and the pause page). It glides to `scale` over `seconds`.
import { memo, useId, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

const BUBBLE = 190;
const IDLE_SCALE = 0.75;

/** The ball itself. It never changes, so it is drawn once and only scaled. */
const Ball = memo(function Ball() {
  const id = `ball${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg width={BUBBLE} height={BUBBLE}>
      <Defs>
        <RadialGradient id={id} cx="35%" cy="30%" r="75%" fx="35%" fy="30%">
          <Stop offset="0" stopColor="#A8E8B4" />
          <Stop offset="0.55" stopColor="#4E9F68" />
          <Stop offset="1" stopColor="#1E4A37" />
        </RadialGradient>
      </Defs>
      <Circle cx={BUBBLE / 2} cy={BUBBLE / 2} r={BUBBLE / 2} fill={`url(#${id})`} />
    </Svg>
  );
});

/** `scale` null = resting. The words inside the ball are the children. */
export function BreathBall({ scale, seconds, children }: { scale: number | null; seconds: number; children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  const size = scale == null || reduceMotion ? IDLE_SCALE : scale;
  const glide = {
    transitionProperty: 'transform',
    transitionDuration: scale == null ? 400 : seconds * 1000,
    transitionTimingFunction: 'ease-in-out',
  } as const;
  return (
    <View style={styles.box}>
      <Animated.View style={[styles.halo, glide, { transform: [{ scale: size * 1.14 }] }]} />
      <Animated.View style={[styles.bubble, glide, { transform: [{ scale: size }] }]}>
        <Ball />
      </Animated.View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: 220, height: 220, alignItems: 'center', justifyContent: 'center' },
  bubble: { position: 'absolute', left: 15, top: 15, width: BUBBLE, height: BUBBLE },
  // A soft ring of light. Cheaper to move than a blurred shadow.
  halo: {
    position: 'absolute',
    left: 15,
    top: 15,
    width: BUBBLE,
    height: BUBBLE,
    borderRadius: BUBBLE / 2,
    backgroundColor: 'rgba(123,211,137,0.16)',
  },
});
