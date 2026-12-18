// Forest design tokens. Every screen pulls colors, radius and fonts from here.
export const tokens = {
  bgTop: '#0B5A3E',
  bgBottom: '#062A1F',
  glass: 'rgba(255,255,255,0.06)',
  glassBorder: 'rgba(255,255,255,0.14)',
  radius: 32,
  softButton: '#163F31',
  glow: '#9BC46A',
  accent: '#F2D57E',
  text: '#F4F7F2',
  muted: '#B8D0C2',
  primaryBg: '#FFFFFF',
  primaryText: '#0B5A3E',
  space: 16,
  font: {
    regular: 'Nunito_400Regular',
    semibold: 'Nunito_600SemiBold',
    bold: 'Nunito_700Bold',
    black: 'Nunito_800ExtraBold',
  },
} as const;
