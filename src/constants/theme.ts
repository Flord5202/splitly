/**
 * Splitly design tokens.
 * A warm, editorial fintech palette: ivory canvas, deep forest ink and an acid-lime accent.
 */

import '@/global.css';

import { Platform } from 'react-native';

export type PaletteType = {
  canvas: string;
  canvasDeep: string;
  surface: string;
  surfaceMuted: string;
  surfaceStrong: string;
  ink: string;
  inkSoft: string;
  muted: string;
  line: string;
  lime: string;
  limeDeep: string;
  limeSoft: string;
  forest: string;
  forestSoft: string;
  green: string;
  greenSoft: string;
  coral: string;
  coralSoft: string;
  blue: string;
  blueSoft: string;
  amber: string;
  amberSoft: string;
  foodSoft: string;
  white: string;
  /** Content that sits on the bright lime accent. Stays dark in both modes. */
  onAccent: string;
  scrim: string;
};

export const LightPalette: PaletteType = {
  canvas: '#F5F3ED',
  canvasDeep: '#EBE7DD',
  surface: '#FFFFFF',
  surfaceMuted: '#F0EDE5',
  surfaceStrong: '#E7E2D7',
  ink: '#111614',
  inkSoft: '#3F4A44',
  muted: '#818A84',
  line: '#E5E1D7',
  lime: '#D8F26B',
  limeDeep: '#C2E343',
  limeSoft: '#F2FAD5',
  forest: '#132019',
  forestSoft: '#1D2E25',
  green: '#1F9D6B',
  greenSoft: '#E4F5ED',
  coral: '#E4614A',
  coralSoft: '#FCEBE7',
  blue: '#5A6CF3',
  blueSoft: '#ECEEFE',
  amber: '#C9932F',
  amberSoft: '#FBF2DE',
  foodSoft: '#FCEEDF',
  white: '#FFFFFF',
  onAccent: '#111614',
  scrim: 'rgba(12, 18, 15, 0.5)',
};

export const DarkPalette: PaletteType = {
  canvas: '#0B100E',
  canvasDeep: '#070B09',
  surface: '#151C18',
  surfaceMuted: '#1C2520',
  surfaceStrong: '#2A352E',
  ink: '#F3F6F1',
  inkSoft: '#C6D0C8',
  muted: '#8C998F',
  line: '#26312A',
  lime: '#D8F26B',
  limeDeep: '#C2E343',
  limeSoft: '#232F18',
  forest: '#16241C',
  forestSoft: '#203126',
  green: '#57D5A4',
  greenSoft: '#122A1F',
  coral: '#FF8C75',
  coralSoft: '#2E1814',
  blue: '#8B98FF',
  blueSoft: '#191C38',
  amber: '#E5B65A',
  amberSoft: '#2B2314',
  foodSoft: '#2C1E13',
  white: '#FFFFFF',
  onAccent: '#111614',
  scrim: 'rgba(0, 0, 0, 0.64)',
};

/** Light palette kept as a static fallback for non-rendered helpers. */
export const Palette = LightPalette;

export type ThemeMode = 'light' | 'dark';

/** Kept for the themed primitives that ship with the Expo starter. */
export const Colors = {
  light: {
    text: LightPalette.ink,
    background: LightPalette.canvas,
    backgroundElement: LightPalette.surfaceMuted,
    backgroundSelected: LightPalette.lime,
    textSecondary: LightPalette.muted,
  },
  dark: {
    text: DarkPalette.ink,
    background: DarkPalette.canvas,
    backgroundElement: DarkPalette.surfaceMuted,
    backgroundSelected: DarkPalette.lime,
    textSecondary: DarkPalette.muted,
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = {
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extrabold: 'Manrope_800ExtraBold',
  sans: 'Manrope_500Medium',
  rounded: 'Manrope_600SemiBold',
  serif: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' }) as string,
  mono: Platform.select({
    ios: 'ui-monospace',
    android: 'monospace',
    default: 'monospace',
  }) as string,
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radii = {
  sm: 12,
  md: 16,
  lg: 22,
  xl: 28,
  xxl: 34,
  pill: 999,
} as const;

export const Layout = {
  maxContentWidth: 520,
  tabBarSpace: 116,
  gutter: 20,
} as const;

/** Avatar / profile colors. Light enough for dark ink initials. */
export const AVATAR_COLORS = [
  '#F4D77C',
  '#F3A88F',
  '#C6B7FB',
  '#9EE3CF',
  '#A9C8F8',
  '#F0B8D3',
  '#D9E8A8',
  '#CBD6DB',
] as const;

export function avatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 100000;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export const BottomTabInset = 0;
export const MaxContentWidth = Layout.maxContentWidth;
