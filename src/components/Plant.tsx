// The focus plant: grows in 4 stages inside a ring that shows time left.
// 0 seed → 1 sprout → 2 young plant → 3 in flower.
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { tokens } from '@/theme/tokens';

const R = 92;
const CIRCUMFERENCE = 2 * Math.PI * R;

/** A leaf growing from the stem at (x, y); dir -1 = left, 1 = right. */
function leaf(x: number, y: number, dir: -1 | 1, s: number) {
  return `M${x} ${y} C${x + dir * s * 0.2} ${y - s * 0.9} ${x + dir * s * 1.1} ${y - s * 0.9} ${x + dir * s * 1.25} ${y - s * 0.55} C${x + dir * s} ${y - s * 0.1} ${x + dir * s * 0.4} ${y + s * 0.05} ${x} ${y} Z`;
}

const LEAF = '#7FB85A';
const STEM = '#9BC46A';

function Growth({ stage }: { stage: 0 | 1 | 2 | 3 }) {
  if (stage === 0) return <Ellipse cx={100} cy={141} rx={7} ry={4.5} fill="#C9A26B" />;

  const top = stage === 1 ? 120 : 90;
  return (
    <G>
      <Path d={`M100 146 Q97 ${(146 + top) / 2} 100 ${top}`} stroke={STEM} strokeWidth={4} fill="none" strokeLinecap="round" />
      {stage === 1 ? (
        <>
          <Path d={leaf(100, 126, -1, 16)} fill={LEAF} />
          <Path d={leaf(100, 124, 1, 16)} fill={LEAF} />
        </>
      ) : (
        <>
          <Path d={leaf(99, 132, -1, 24)} fill={LEAF} />
          <Path d={leaf(99, 124, 1, 24)} fill={LEAF} />
          <Path d={leaf(100, 108, -1, 18)} fill={STEM} />
          <Path d={leaf(100, 102, 1, 18)} fill={STEM} />
        </>
      )}
      {stage === 3 && (
        <G>
          {[0, 72, 144, 216, 288].map((a) => {
            const rad = (a * Math.PI) / 180;
            return <Circle key={a} cx={100 + Math.sin(rad) * 10} cy={82 - Math.cos(rad) * 10} r={8} fill={tokens.accent} />;
          })}
          <Circle cx={100} cy={82} r={6} fill="#E8A33D" />
        </G>
      )}
    </G>
  );
}

type Props = { stage: 0 | 1 | 2 | 3; /** 0..1 of the ring still to go. */ remaining: number; size?: number };

export function Plant({ stage, remaining, size = 240 }: Props) {
  const offset = CIRCUMFERENCE * (1 - Math.max(0, Math.min(1, remaining)));
  return (
    <View style={{ width: size, height: size }} aria-hidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 200 200" style={StyleSheet.absoluteFill}>
        <Circle cx={100} cy={100} r={R} stroke={tokens.glassBorder} strokeWidth={6} fill="rgba(0,0,0,0.12)" />
        <Circle
          cx={100}
          cy={100}
          r={R}
          stroke={tokens.glow}
          strokeWidth={6}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
          strokeDashoffset={offset}
          transform="rotate(-90 100 100)"
        />
        {/* Pot and soil */}
        <Path d="M72 152 L128 152 L121 182 L79 182 Z" fill="#8B5E3C" />
        <Rect x={67} y={145} width={66} height={10} rx={4} fill="#A0704A" />
        <Ellipse cx={100} cy={146} rx={29} ry={4} fill="#3B2A1E" />
      </Svg>
      {/* Re-mounts on each new stage so it fades in as it "grows". */}
      <Animated.View key={stage} entering={FadeIn.duration(700)} style={StyleSheet.absoluteFill}>
        <Svg width={size} height={size} viewBox="0 0 200 200">
          <Growth stage={stage} />
        </Svg>
      </Animated.View>
    </View>
  );
}
