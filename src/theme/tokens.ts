// Forest design tokens. Every screen pulls colors, radius and fonts from here.
export const tokens = {
  bgTop: '#0B5A3E',
  bgBottom: '#062A1F',
  glass: 'rgba(255,255,255,0.06)',
  glassBorder: 'rgba(255,255,255,0.14)',
  /** Brighter top edge on cards, like light catching glass. */
  glassHighlight: 'rgba(255,255,255,0.24)',
  radius: 32,
  softButton: '#163F31',
  glow: '#9BC46A',
  accent: '#F2D57E',
  text: '#F4F7F2',
  muted: '#B8D0C2',
  primaryBg: '#FFFFFF',
  primaryText: '#0B5A3E',
  // Backdrop
  ridgeFar: '#0A4632',
  ridgeNear: '#04201A',
  sunlight: '#F2D57E',
  firefly: '#E9F5A8',
  tabBar: '#05241B',
  cardShadow: '0px 10px 28px rgba(0, 0, 0, 0.28)',
  space: 16,
  font: {
    regular: 'Nunito_400Regular',
    semibold: 'Nunito_600SemiBold',
    bold: 'Nunito_700Bold',
    black: 'Nunito_800ExtraBold',
  },
} as const;
