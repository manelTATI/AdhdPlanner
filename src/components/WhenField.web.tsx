// The browser's own date and time picker (on iPhone: the wheel).
import { colors, font } from '@/theme';

import type { WhenProps } from './WhenField';

/** iPhones show an empty date or time box as a blank box, so we write what it is for. */
const TOUCH = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;

export function WhenField({ type, value, onChange, label }: WhenProps) {
  const hint = TOUCH && !value;
  return (
    <div style={{ position: 'relative', width: '100%' }}>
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
        color: hint ? 'transparent' : colors.text,
        textAlign: 'left',
        colorScheme: 'dark',
        outline: 'none',
        WebkitAppearance: 'none',
      }}
    />
      {hint && (
        <span style={{ position: 'absolute', left: 12, top: 0, lineHeight: '44px', pointerEvents: 'none', fontFamily: font[600], fontSize: 16, color: colors.textMuted }}>
          {type === 'date' ? 'Pick a day' : 'Pick a time'}
        </span>
      )}
    </div>
  );
}
