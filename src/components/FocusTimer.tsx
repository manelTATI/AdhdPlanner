// The Focus timer: a 230 px ring with a yellow progress arc (from the top, clockwise),
// the time near the top and an original plant in a terracotta pot that grows with progress.
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { colors, font } from '@/theme';

const SIZE = 230;
const R = 116;
const C = 2 * Math.PI * R;

type Props = {
  /** 0..1 of the round done (fills the arc). */
  progress: number;
  /** 0..1 how grown the plant is. */
  growth: number;
  time: string;
  timeLabel: string;
};

/** A leaf from (x, y) curving out to one side; dir -1 = left, 1 = right. */
function leaf(x: number, y: number, dir: -1 | 1, s: number) {
  return `M${x} ${y} C${x + dir * s * 0.25} ${y - s * 0.75} ${x + dir * s * 1.05} ${y - s * 0.85} ${x + dir * s * 1.3} ${y - s * 0.5} C${x + dir * s * 1.05} ${y - s * 0.05} ${x + dir * s * 0.45} ${y + s * 0.08} ${x} ${y} Z`;
}

export function FocusTimer({ progress, growth, time, timeLabel }: Props) {
  const p = Math.max(0, Math.min(1, progress));
  const g = Math.max(0, Math.min(1, growth));
  const stemTop = 196 - (14 + g * 72); // grows from just above the soil up to ~110
  const leafSize = 10 + g * 10;

  return (
    <View style={styles.wrap}>
      <Svg width={SIZE} height={SIZE} viewBox="0 0 260 260" aria-hidden>
        <Circle cx={130} cy={130} r={R} stroke="#173A2B" strokeWidth={14} fill="none" />
        {p > 0 && (
          <Circle
            cx={130}
            cy={130}
            r={R}
            stroke={colors.yellow}
            strokeWidth={14}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${C} ${C}`}
            strokeDashoffset={C * (1 - p)}
            transform="rotate(-90 130 130)"
          />
        )}
        {/* Stem and two leaves that rise with it */}
        <Path d={`M130 197 Q127 ${(197 + stemTop) / 2} 130 ${stemTop}`} stroke={colors.leafB} strokeWidth={4} fill="none" strokeLinecap="round" />
        <Path d={leaf(130, stemTop + 8, -1, leafSize)} fill={colors.leafA} />
        <Path d={leaf(130, stemTop + 4, 1, leafSize)} fill={colors.leafB} />
        {/* Pot */}
        <Path d="M100 196h60l-7 26h-46z" fill={colors.pot} />
        <Path d="M97 190h66v8H97z" fill={colors.pot} opacity={0.85} />
      </Svg>
      <Text style={styles.time} accessibilityLabel={timeLabel} accessibilityRole="timer">
        {time}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: SIZE, height: SIZE, alignSelf: 'center' },
  time: {
    position: 'absolute',
    top: 36,
    left: 0,
    right: 0,
    textAlign: 'center',
    fontFamily: font[800],
    fontSize: 40,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
});
