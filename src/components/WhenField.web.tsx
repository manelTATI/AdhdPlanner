// The browser's own date and time picker (on iPhone: the wheel).
import { colors, font } from '@/theme';

import type { WhenProps } from './WhenField';

export function WhenField({ type, value, onChange, label }: WhenProps) {
  return (
    <input
      type={type}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value.slice(0, type === 'date' ? 10 : 5) || null)}
      aria-label={label}
      style={{
        height: 44,
        width: '100%',
        minWidth: 0,
        boxSizing: 'border-box',
        backgroundColor: colors.bgDeep,
        border: `2px solid ${colors.line}`,
        borderRadius: 12,
        padding: '0 8px',
        fontFamily: font[700],
        fontSize: 16, // smaller makes iPhone zoom in
        color: colors.text,
        colorScheme: 'dark',
        outline: 'none',
        WebkitAppearance: 'none',
      }}
    />
  );
}
