// Small line icons for the tab bar: a thought cloud, a sun and a sprout.
import type { ColorValue } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

type IconProps = { color: ColorValue; size?: number };

const line = { fill: 'none', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export function CloudIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M7 17h10a4 4 0 0 0 .6-7.96A5.5 5.5 0 0 0 7.1 9.1 4 4 0 0 0 7 17z" stroke={color} {...line} />
      <Circle cx="6" cy="20.5" r="1" fill={color} />
    </Svg>
  );
}

export function SunIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx="12" cy="12" r="4" stroke={color} {...line} />
      <Path
        d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"
        stroke={color}
        {...line}
      />
    </Svg>
  );
}

export function SproutIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 21v-9" stroke={color} {...line} />
      <Path d="M12 12c0-4 2.5-6.5 7-6.5 0 4.5-2.5 6.5-7 6.5z" stroke={color} {...line} />
      <Path d="M12 14.5C12 11.5 10 9.5 5.5 9.5c0 3.5 2 5 6.5 5z" stroke={color} {...line} />
    </Svg>
  );
}
