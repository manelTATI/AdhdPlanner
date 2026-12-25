// Design tokens for Phase 1. Every screen and component takes its look from here.
export const colors = {
  bg: '#0F2A1F', // every dark screen
  bgDeep: '#0B2118', // tab bar, inputs, bar tracks
  pageWeb: '#08170F', // around the phone column on web
  card: 'rgba(23,58,43,0.85)',
  cardBorder: 'rgba(123,211,137,0.18)',
  cardStrong: '#1E4A37',
  line: '#2C5A45', // outlines of secondary buttons and chips
  text: '#F4F1E6',
  textSoft: '#CFE0D4',
  textMuted: '#B9CBBF', // never use a darker grey for text
  yellow: '#F5C84C', // ONLY wins and main buttons
  green: '#7BD389', // done ticks, step bars
  ringIdle: '#6E9682', // empty check circle
  catOrange: '#F2A65A',
  catCream: '#FFE6B8',
  tagStudy: '#C9B6FF',
  tagWork: '#8FC7FF',
  tagHome: '#F2A7C3',
  tagEasy: '#7BD389',
  pot: '#B5734A',
  leafA: '#7BD389',
  leafB: '#5DBB73',
  blue: '#8FC7FF',
};
/** Calendar: one colour per subject (yellow is left out: it is for wins and main buttons). */
export const SUBJECT_COLORS = ['#C9B6FF', '#8FC7FF', '#F2A7C3', '#F2A65A', '#7BD389', '#6FD6CF', '#F08C7A', '#D8C9A3'];
export const subjectColor = (n: number) => SUBJECT_COLORS[n] ?? colors.ringIdle;

export const radius = { card: 18, bigCard: 22, button: 18, input: 16, pill: 999 };
export const space = { screen: 20, gap: 18, cardPad: 14 };
export const type = { title: 26, h2: 18, body: 16, small: 14, tiny: 12, timer: 40 };

/** The phone the design is drawn for. On web the app sits in a column this wide. */
export const PHONE_WIDTH = 390;

/** Nunito by weight. Use as `fontFamily: font[800]`. */
export const font = {
  400: 'Nunito_400Regular',
  600: 'Nunito_600SemiBold',
  700: 'Nunito_700Bold',
  800: 'Nunito_800ExtraBold',
} as const;
