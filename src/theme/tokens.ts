import { Platform } from 'react-native';

export const Fonts = {
  regular: Platform.select({ web: 'Figtree, Geist_400Regular, sans-serif', default: 'Geist_400Regular' }),
  medium: Platform.select({ web: 'Figtree, Geist_500Medium, sans-serif', default: 'Geist_500Medium' }),
  semibold: Platform.select({ web: 'Figtree, Geist_600SemiBold, sans-serif', default: 'Geist_600SemiBold' }),
  bold: Platform.select({ web: '"Bricolage Grotesque", Geist_700Bold, sans-serif', default: 'Geist_700Bold' }),
  extrabold: Platform.select({ web: '"Bricolage Grotesque", Geist_800ExtraBold, sans-serif', default: 'Geist_800ExtraBold' }),
  mono: 'GeistMono_400Regular',
  monoMedium: 'GeistMono_500Medium',
} as const;

export const Spacing = {
  xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32,
} as const;

export const Radius = {
  sm: 8, md: 12, lg: 14, xl: 18, xxl: 24, sheet: 24, pill: 999,
} as const;

export const MaxContentWidth = 720;

export const Brand = {
  basil: '#1F5A3D',
  basilDark: '#17452F',
  tomato: '#E5432D',
  yolk: '#FFC531',
  blueberry: '#4B5BD6',
  ink: '#1F2421',
  mint: '#DDF0E3',
  custard: '#FAF0DE',
};

const light = {
  bg: '#F6F7F4',
  surface: '#FFFFFF',
  surfaceAlt: Brand.mint,
  warm: Brand.custard,
  placeholder: '#E6ECE5',
  placeholderLine: '#B7C8BB',
  fg: Brand.ink,
  sub: '#555F57',
  line: '#DDE2DA',
  primary: Brand.basil,
  primaryEdge: Brand.basilDark,
  onPrimary: '#FFFFFF',
  inverseBg: Brand.basilDark,
  inverseFg: '#FFFFFF',
  inverseSub: '#DDF0E3',
  inverseSubtleBg: '#356A51',
  accent: '#A03425',
  badgeBg: '#EAEAFF',
  badgeFg: '#333EAA',
  scrim: 'rgba(31, 36, 33, 0.48)',
  toastBg: Brand.ink,
  toastFg: '#FFFFFF',
  toastAction: Brand.yolk,
};

export type Palette = { [Key in keyof typeof light]: string };

export const Colors: Record<'light' | 'dark', Palette> = {
  light,
  dark: {
    ...light,
    bg: '#171E19',
    surface: '#222C24',
    surfaceAlt: '#2B4534',
    warm: '#392E20',
    placeholder: '#324135',
    placeholderLine: '#516757',
    fg: '#F6F7F4',
    sub: '#B7C6B9',
    line: '#3C4E41',
    primary: '#9DE1B5',
    primaryEdge: '#62B982',
    onPrimary: '#14291B',
    inverseBg: '#284C37',
    inverseSubtleBg: '#3E6950',
    accent: '#FFAB9D',
    badgeBg: '#353875',
    badgeFg: '#EAEAFF',
    scrim: 'rgba(0, 0, 0, 0.62)',
    toastBg: '#E8F5EA',
    toastFg: Brand.ink,
    toastAction: Brand.basilDark,
  },
};
