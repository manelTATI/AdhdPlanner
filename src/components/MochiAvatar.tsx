// Mochi, the app's original cat. One SVG (viewBox 0 0 48 48) that sits in a cream circle.
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

import { colors } from '@/theme';

type Props = {
  /** Size of the drawing. */
  size: number;
  /** Size of the cream circle; defaults to a little bigger than the drawing. */
  circle?: number;
  style?: StyleProp<ViewStyle>;
};

export function MochiAvatar({ size, circle = Math.round(size * 1.15), style }: Props) {
  return (
    <View
      style={[
        { width: circle, height: circle, borderRadius: circle / 2, backgroundColor: colors.catCream, alignItems: 'center', justifyContent: 'center' },
        style,
      ]}
      accessibilityRole="image"
      accessibilityLabel="Mochi the cat"
    >
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <Path d="M7 22L9 3l12 10z" fill={colors.catOrange} />
        <Path d="M41 22L39 3 27 13z" fill={colors.catOrange} />
        <Path d="M11 8l1.2 8 5.5-3.5z" fill="#F7C9D4" />
        <Path d="M37 8l-1.2 8-5.5-3.5z" fill="#F7C9D4" />
        <Ellipse cx={24} cy={27} rx={18.5} ry={16} fill={colors.catOrange} />
        <Path d="M24 12v4.5M19.5 13l1.2 3.5M28.5 13l-1.2 3.5" stroke="#D9833A" strokeWidth={1.8} strokeLinecap="round" />
        <Ellipse cx={24} cy={33} rx={10.5} ry={8} fill="#FFF1DC" />
        <Ellipse cx={16.5} cy={25.5} rx={2.8} ry={3.4} fill="#2A1A10" />
        <Ellipse cx={31.5} cy={25.5} rx={2.8} ry={3.4} fill="#2A1A10" />
        <Circle cx={17.6} cy={24.2} r={1} fill="#FFFFFF" />
        <Circle cx={32.6} cy={24.2} r={1} fill="#FFFFFF" />
        <Path d="M22.3 30h3.4L24 32z" fill="#E86A8A" />
        <Path d="M24 32c-.7 1.7-2.7 1.8-3.4.6M24 32c.7 1.7 2.7 1.8 3.4.6" stroke="#6B3B1F" strokeWidth={1.1} fill="none" strokeLinecap="round" />
        <Circle cx={12.5} cy={31} r={2.4} fill="#F78FA7" opacity={0.6} />
        <Circle cx={35.5} cy={31} r={2.4} fill="#F78FA7" opacity={0.6} />
        <Path d="M3 28.5l8 .5M3.5 32.5l7.5-1.5M45 28.5l-8 .5M44.5 32.5l-7.5-1.5" stroke="#6B3B1F" strokeWidth={0.9} strokeLinecap="round" />
      </Svg>
    </View>
  );
}
