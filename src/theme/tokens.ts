/**
 * Design tokens — Rizerv brand on "Liquid Glass" (iOS 26 style) adapted for an Arabic-first barber booking app.
 * Figma reference: https://www.figma.com/design/wa4Az0aK4vYunlv3nCxkf1 (page "Liquid Glass v1").
 * Contrast notes (WCAG): text on surface ≥ 4.5:1 in both themes; onPrimary on primary ≥ 4.5:1.
 * Components must read colors from `useTheme().colors`, never raw hex.
 */

/** Rizerv brand, from the Visual Identity guide v1.0 (rich navy, mint, white). Mirrors the CSS vars in global.css. */
export const brand = { navy: '#0B1F4D', mint: '#22D3A6', white: '#FFFFFF' };

const light = {
  background: '#F4F6FA',
  surface: '#FFFFFF',
  surfaceMuted: '#EBEFF5',
  surfaceInk: brand.navy, // dark hero cards in both themes
  onInk: '#FFFFFF',
  onInkMuted: '#B4C0D6',

  text: brand.navy,
  textMuted: '#4A5872',
  textSubtle: '#5F6B84',

  /** mint fill: buttons, selected pills. Never as text/border on light surfaces (1.9:1). */
  primary: brand.mint,
  primaryBright: '#6FE2C5', // glow on ink heroes
  primaryPressed: '#20C19D',
  onPrimary: brand.navy,
  /** the brand color wherever it draws on a surface: text, icons, borders, active tab */
  primaryStrong: '#0E795F',
  primarySoft: '#E0F9F3',
  onPrimarySoft: '#0D6A53',

  accent: '#B45309',
  accentSoft: '#FDF1E1',

  success: '#15803D',
  successSoft: '#E5F6EA',
  warning: '#B45309',
  warningSoft: '#FDF1E1',
  danger: '#C92A2A',
  dangerSoft: '#FDECEC',
  info: '#1D4ED8',
  infoSoft: '#E6EDFD',

  border: '#E1E6EF',
  borderStrong: '#C7D0DE',
  scrim: 'rgba(11, 31, 77, 0.55)',
  shadow: brand.navy,

  /** Card/chrome fills where native Liquid Glass isn't used. Solid: the page is one flat color. */
  glass: '#FFFFFF',
  glassStrong: '#FFFFFF',
  glassBorder: 'rgba(11, 31, 77, 0.06)',
  glassPressed: '#F6F8FB',
  /** active "lens" behind the selected tab */
  lens: 'rgba(34, 211, 166, 0.18)',
};

const dark: typeof light = {
  background: '#061127', // navy-tinted, not black: the brand carries into dark mode
  surface: '#0C1B38',
  surfaceMuted: '#112344',
  surfaceInk: '#102654',
  onInk: '#FFFFFF',
  onInkMuted: '#B4C0D6',

  text: '#EEF2F8',
  textMuted: '#B4C0D6',
  textSubtle: '#8C9AB5',

  primary: brand.mint,
  primaryBright: '#6FE2C5',
  primaryPressed: '#6FE2C5',
  onPrimary: brand.navy,
  primaryStrong: brand.mint,
  primarySoft: '#0B343E',
  onPrimarySoft: '#64E0C1',

  accent: '#FBBF24',
  accentSoft: '#2E2410',

  success: '#4ADE80',
  successSoft: '#10291A',
  warning: '#FBBF24',
  warningSoft: '#2E2410',
  danger: '#F87171',
  dangerSoft: '#341616',
  info: '#93B4FD',
  infoSoft: '#16213D',

  border: '#1C2E50',
  borderStrong: '#2C4066',
  scrim: 'rgba(0, 0, 0, 0.65)',
  shadow: '#000000',

  glass: '#0C1B38',
  glassStrong: '#0C1B38',
  glassBorder: 'rgba(255, 255, 255, 0.07)',
  glassPressed: '#13264A',
  lens: 'rgba(34, 211, 166, 0.16)',
};

export const palettes = { light, dark };
export type Colors = typeof light;

/** 4/8 rhythm */
export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 } as const;

export const radius = { sm: 10, md: 14, lg: 20, xl: 24, xxl: 30, pill: 999 } as const;

export const iconSize = { sm: 16, md: 20, lg: 24, xl: 28 } as const;
export const iconStroke = 1.9;

/** Minimum touch target (iOS 44pt / Android 48dp) */
export const hitTarget = 48;

export const fonts = {
  regular: 'Cairo_400Regular',
  medium: 'Cairo_500Medium',
  semibold: 'Cairo_600SemiBold',
  bold: 'Cairo_700Bold',
} as const;

/** Arabic glyphs need generous line-height. Body never below 14. */
export const type = {
  display: { fontFamily: fonts.bold, fontSize: 30, lineHeight: 42 },
  title: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 32 },
  heading: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 28 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 26 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 26 },
  label: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 22 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 20 },
  overline: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 18 },
} as const;
export type TypeVariant = keyof typeof type;

/** Soft, low-spread elevation. Solid surfaces only: Android `elevation` draws artifacts through translucent fills. */
export const elevation = (c: Colors, level: 1 | 2 = 1) => ({
  shadowColor: c.shadow,
  shadowOpacity: level === 1 ? 0.06 : 0.12,
  shadowRadius: level === 1 ? 12 : 24,
  shadowOffset: { width: 0, height: level === 1 ? 4 : 10 },
  elevation: level === 1 ? 2 : 6,
});

/** Shadow for translucent (glass) surfaces: iOS/web shadow props only, no Android `elevation`. */
export const glassShadow = (c: Colors, level: 1 | 2 = 1) => ({
  shadowColor: c.shadow,
  shadowOpacity: level === 1 ? 0.07 : 0.14,
  shadowRadius: level === 1 ? 16 : 28,
  shadowOffset: { width: 0, height: level === 1 ? 6 : 12 },
});
