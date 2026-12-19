// Mochi, the app's original cat. One SVG (viewBox 0 0 48 48) that sits in a cream circle.
// Moods change only small parts of the same face: cheering (on wins), thinking (while the AI
// works) and sleepy (offline or at the daily AI limit).
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, Path, Text as SvgText } from 'react-native-svg';

import { colors } from '@/theme';

type Props = {
  /** Size of the drawing. */
  size: number;
  /** Size of the cream circle; defaults to a little bigger than the drawing. */
  circle?: number;
  style?: StyleProp<ViewStyle>;
  mood?: MochiMood;
};

export type MochiMood = 'normal' | 'cheering' | 'thinking' | 'sleepy';

const MOOD_LABEL: Record<MochiMood, string> = {
  normal: 'Mochi the cat',
  cheering: 'Mochi the cat, cheering',
  thinking: 'Mochi the cat, thinking',
  sleepy: 'Mochi the cat, sleepy',
};

export function MochiAvatar({ size, circle = Math.round(size * 1.15), style, mood = 'normal' }: Props) {
  return (
    <View
      style={[
        { width: circle, height: circle, borderRadius: circle / 2, backgroundColor: colors.catCream, alignItems: 'center', justifyContent: 'center' },
        style,
      ]}
      accessibilityRole="image"
      accessibilityLabel={MOOD_LABEL[mood]}
    >
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <Path d="M7 22L9 3l12 10z" fill={colors.catOrange} />
        <Path d="M41 22L39 3 27 13z" fill={colors.catOrange} />
        <Path d="M11 8l1.2 8 5.5-3.5z" fill="#F7C9D4" />
        <Path d="M37 8l-1.2 8-5.5-3.5z" fill="#F7C9D4" />
        <Ellipse cx={24} cy={27} rx={18.5} ry={16} fill={colors.catOrange} />
        <Path d="M24 12v4.5M19.5 13l1.2 3.5M28.5 13l-1.2 3.5" stroke="#D9833A" strokeWidth={1.8} strokeLinecap="round" />
        <Ellipse cx={24} cy={33} rx={10.5} ry={8} fill="#FFF1DC" />
        <Eyes mood={mood} />
        <Path d="M22.3 30h3.4L24 32z" fill="#E86A8A" />
        <Path d="M24 32c-.7 1.7-2.7 1.8-3.4.6M24 32c.7 1.7 2.7 1.8 3.4.6" stroke="#6B3B1F" strokeWidth={1.1} fill="none" strokeLinecap="round" />
        <Circle cx={12.5} cy={31} r={2.4} fill="#F78FA7" opacity={0.6} />
        <Circle cx={35.5} cy={31} r={2.4} fill="#F78FA7" opacity={0.6} />
        <Path d="M3 28.5l8 .5M3.5 32.5l7.5-1.5M45 28.5l-8 .5M44.5 32.5l-7.5-1.5" stroke="#6B3B1F" strokeWidth={0.9} strokeLinecap="round" />
        {mood === 'cheering' && (
          <>
            {/* raised paws */}
            <Ellipse cx={6.5} cy={37} rx={4.2} ry={3.6} fill={colors.catOrange} />
            <Ellipse cx={41.5} cy={37} rx={4.2} ry={3.6} fill={colors.catOrange} />
            <Ellipse cx={6.5} cy={37.6} rx={2.2} ry={1.8} fill="#FFF1DC" />
            <Ellipse cx={41.5} cy={37.6} rx={2.2} ry={1.8} fill="#FFF1DC" />
          </>
        )}
        {mood === 'thinking' && (
          <>
            <Circle cx={42} cy={7} r={5.5} fill="#FFFFFF" />
            <Circle cx={37.2} cy={13.2} r={1.3} fill="#FFFFFF" />
            <SvgText x={42} y={10.2} fontSize={8} fontWeight="bold" fill="#6B3B1F" textAnchor="middle">
              ?
            </SvgText>
          </>
        )}
        {mood === 'sleepy' && (
          <SvgText x={42} y={10} fontSize={9} fontWeight="bold" fill="#6B3B1F" textAnchor="middle">
            z
          </SvgText>
        )}
      </Svg>
    </View>
  );
}

function Eyes({ mood }: { mood: MochiMood }) {
  if (mood === 'cheering') {
    // closed happy eyes: ^ ^
    return (
      <Path d="M13.5 27l3-3.5 3 3.5M28.5 27l3-3.5 3 3.5" stroke="#2A1A10" strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    );
  }
  if (mood === 'sleepy') {
    // half-closed eyes
    return (
      <>
        <Path d="M13.7 25.5a2.8 2.2 0 0 0 5.6 0z" fill="#2A1A10" />
        <Path d="M28.7 25.5a2.8 2.2 0 0 0 5.6 0z" fill="#2A1A10" />
        <Path d="M13.2 25.4h6.6M28.2 25.4h6.6" stroke="#6B3B1F" strokeWidth={1} strokeLinecap="round" />
      </>
    );
  }
  const up = mood === 'thinking' ? -1.4 : 0; // looking up while thinking
  return (
    <>
      <Ellipse cx={16.5} cy={25.5 + up} rx={2.8} ry={3.4} fill="#2A1A10" />
      <Ellipse cx={31.5} cy={25.5 + up} rx={2.8} ry={3.4} fill="#2A1A10" />
      <Circle cx={17.6} cy={24.2 + up * 1.4} r={1} fill="#FFFFFF" />
      <Circle cx={32.6} cy={24.2 + up * 1.4} r={1} fill="#FFFFFF" />
    </>
  );
}
