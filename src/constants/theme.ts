/**
 * Examly design system — single source of truth.
 *
 * Brand: premium, minimal, intelligent, focused, quietly bold.
 * Accent is the "maturità" green of the landing page.
 * Light is the default and dominant theme; dark is a deep-forest night
 * interpretation of the same palette, not a generic grey dark mode.
 */

export type ThemeName = 'light' | 'dark';

export type ColorTokens = {
  background: string;
  text: string;
  accent: string;
  muted: string;
  card: string;
  border: string;
  /** Secondary copy: labels, metadata, captions. */
  textMuted: string;
  /** Tertiary copy: timestamps, disabled states. */
  textSubtle: string;
  /** Text/icon color placed on top of `accent`. */
  onAccent: string;
  /** Low-opacity accent wash for badges and selected rows. */
  accentMuted: string;
  /**
   * The brand's second family: a terracotta warmed off the same earthy base
   * as the green, so the two read as one palette rather than two brands.
   *
   * Reserved for exactly three meanings, never decoration:
   * 1. an argomento lagging behind the rest of its exam (`topicStatus`
   *    `attenzione`), 2. a deadline that is close, 3. a session that was
   *    skipped and rescheduled. If it shows up anywhere else, that's a bug.
   */
  warm: string;
  /** Low-opacity `warm` wash — the badge/row background counterpart. */
  warmMuted: string;
  /** Text/icon color placed on top of a solid `warm` fill. */
  onWarm: string;
  /** Semantic states, kept within the brand's green family. */
  success: string;
  warning: string;
  danger: string;
  /** Overlay behind a modal/bottom sheet. */
  scrim: string;
  /** Background behind an "inset grouped" section — same wash as `muted`, named for that role. */
  grouped: string;
  /** Hairline between rows inside a grouped section — same value as `border`, named for that role. */
  separator: string;
};

const light: ColorTokens = {
  // Barely tinted toward the brand green rather than neutral off-white —
  // enough that a white card reads as sitting *on* something, not as a
  // border drawn on the same paper. Deliberately not a visible gradient.
  background: '#fbfcfa',
  text: '#10201a',
  accent: '#1e6f4c',
  muted: '#f1f5f2',
  card: '#ffffff',
  border: '#e0e6e1',
  textMuted: '#4e6159',
  // Was #7d8f87 (3.1–3.4:1 on card/background/muted — fails WCAG AA's 4.5:1
  // for normal text), then #64726c; deepened once more when `grouped` got
  // its stronger green wash, so it still clears 4.5:1 on *every* surface
  // (worst case now `grouped`, 4.68:1) while staying subtler than
  // `textMuted`.
  textSubtle: '#626f69',
  onAccent: '#fcfcfa',
  accentMuted: '#1e6f4c14',
  warm: '#9c4a24',
  warmMuted: '#9c4a2414',
  onWarm: '#fcfcfa',
  success: '#1e6f4c',
  warning: '#8a6300',
  danger: '#9f1239',
  scrim: '#10201a40',
  // A full step deeper than `muted`, so a section sitting on `grouped`
  // separates from the page by tone instead of by a hairline.
  grouped: '#eef3ef',
  separator: '#e0e6e1',
};

const dark: ColorTokens = {
  background: '#0b1512',
  text: '#f1f5f2',
  accent: '#2fa876',
  muted: '#182420',
  card: '#101c17',
  border: '#ffffff14',
  textMuted: '#a3b3ab',
  // Was #75857d (4.12:1 on `muted` — fails WCAG AA's 4.5:1). Lightened to
  // clear 4.5:1 against every dark-theme surface (worst case `muted` at
  // 4.64:1).
  textSubtle: '#7d8e86',
  onAccent: '#0b1512',
  accentMuted: '#2fa8761f',
  warm: '#e09468',
  warmMuted: '#e094681f',
  onWarm: '#0b1512',
  success: '#2fa876',
  warning: '#d9b341',
  danger: '#e4849a',
  scrim: '#00000099',
  grouped: '#182420',
  separator: '#ffffff14',
};

export const Colors: Record<ThemeName, ColorTokens> = { light, dark };

/** 4-based spacing scale. Generous whitespace, no ad-hoc values. */
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  '2xl': 32,
  '3xl': 48,
} as const;

/**
 * Corner radii. The scale was rebuilt around a simple rule: anything you
 * *press* is fully rounded (`pill`), anything that *holds* content is softly
 * rounded (`base` → `card` → `sheet`). The old 6px base made every control
 * read as a small rectangle with the corners filed off, which is most of
 * what made the app look like a 2019 form.
 *
 * `full` stays as the legacy alias for `pill` so existing call sites keep
 * working; new code should say `pill`.
 */
export const Radius = {
  /** Progress fills and other thin bars. */
  sm: 8,
  /** Inputs, surfaces and anything that isn't pressed or a card. */
  base: 14,
  md: 16,
  lg: 18,
  /** Reserved for `Card` only. */
  card: 20,
  /** Reserved for `BottomSheet`'s top corners only. */
  sheet: 28,
  /** Buttons, chips, badges, the tab bar's capsule and its pill. */
  pill: 999,
  full: 9999,
} as const;

/** Hairline borders — the structure of the UI comes from lines, not shadows. */
export const BorderWidth = {
  hairline: 1,
  thick: 2,
} as const;

export const FontFamily = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export type TypeToken = {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
};

/**
 * Legacy variant names, kept exactly as every screen already references them
 * via `<Text variant="...">`. Values are refreshed to the iOS-like scale
 * below (docs/design-language.md §4's mapping table) — same keys, so no
 * screen or component changes shape; only the numbers move a little closer
 * to the iOS type scale each name already stood in for.
 */
export const Typography = {
  /** → iOS Large Title (34/41). */
  display: {
    fontFamily: FontFamily.bold,
    fontSize: 34,
    lineHeight: 41,
    letterSpacing: -0.8,
  },
  /** → iOS Title 1 (28/34). Big page titles (Home, Esami, dettaglio esame…). */
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.5,
  },
  /** → iOS Headline (17/22). Card and section titles. */
  heading: {
    fontFamily: FontFamily.semibold,
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.1,
  },
  /** → iOS Callout (16/21), medium weight. Emphasized text inside rows. */
  bodyMedium: {
    fontFamily: FontFamily.medium,
    fontSize: 16,
    lineHeight: 21,
    letterSpacing: 0,
  },
  /** → iOS Callout (16/21). Standard body copy. */
  body: {
    fontFamily: FontFamily.regular,
    fontSize: 16,
    lineHeight: 21,
    letterSpacing: 0,
  },
  /** → iOS Subhead (15/20). Metadata, secondary captions. */
  caption: {
    fontFamily: FontFamily.regular,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0,
  },
  /** → iOS Caption (12/16) in metrics; kept as the uppercase section eyebrow. */
  label: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.8,
  },
} as const satisfies Record<string, TypeToken>;

/**
 * The iOS type scale by its own names, in Inter. Not wired into any screen
 * yet — `Typography` above (used by every `<Text variant="...">` today)
 * stays the single source `Text` renders from, so nothing breaks. Future
 * components (the large-title-that-shrinks page header, §5 of the design
 * doc) should read from here directly, e.g. `theme.typeScale.title1`.
 */
export const IOSTypeScale = {
  largeTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 34,
    lineHeight: 41,
    letterSpacing: -0.8,
  },
  title1: {
    fontFamily: FontFamily.bold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.5,
  },
  title2: {
    fontFamily: FontFamily.semibold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.3,
  },
  title3: {
    fontFamily: FontFamily.semibold,
    fontSize: 20,
    lineHeight: 25,
    letterSpacing: -0.2,
  },
  headline: {
    fontFamily: FontFamily.semibold,
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.1,
  },
  body: {
    fontFamily: FontFamily.regular,
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: 0,
  },
  callout: {
    fontFamily: FontFamily.regular,
    fontSize: 16,
    lineHeight: 21,
    letterSpacing: 0,
  },
  subhead: {
    fontFamily: FontFamily.regular,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0,
  },
  footnote: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0,
  },
  caption: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0,
  },
} as const satisfies Record<string, TypeToken>;

export type ShadowToken = {
  shadowColor: string;
  shadowOffset: { width: number; height: number };
  shadowOpacity: number;
  shadowRadius: number;
  elevation: number;
};

/**
 * Green-tinted elevation in exactly two steps — `sm` is a resting card
 * (the app's default separation, replacing the hairline border), `md` is a
 * card that asks to be looked at first. Both are wide and low-opacity: the
 * shadow should read as the card lifting off a tinted page, never as a
 * grey drop shadow drawn around a box.
 *
 * React Native paints one shadow per view, so "two levels" is this scale,
 * not two stacked shadows on one card.
 */
const shadows: Record<ThemeName, Record<'none' | 'sm' | 'md', ShadowToken>> = {
  light: {
    none: {
      shadowColor: 'transparent',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
      elevation: 0,
    },
    sm: {
      shadowColor: '#0f2019',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
      elevation: 2,
    },
    md: {
      shadowColor: '#0f2019',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.1,
      shadowRadius: 20,
      elevation: 6,
    },
  },
  dark: {
    // A shadow barely reads on a near-black page, so the dark theme leans
    // on `Surface`'s hairline for definition and keeps these mostly for
    // Android's elevation compositing.
    none: {
      shadowColor: 'transparent',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
      elevation: 0,
    },
    sm: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.35,
      shadowRadius: 8,
      elevation: 2,
    },
    md: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.45,
      shadowRadius: 20,
      elevation: 6,
    },
  },
};

export type MaterialsTokens = {
  /**
   * Opacity of the `colors.card` fill behind bars and sheets. The glass /
   * blur treatment was removed on purpose: it read as a smudge over
   * scrolling content rather than as a surface, and legibility behind a
   * tab bar matters more than the effect. Kept just under 1 so the bar
   * still feels layered over the page, not welded to it.
   */
  barOpacity: number;
};

const materials: Record<ThemeName, MaterialsTokens> = {
  light: { barOpacity: 0.97 },
  dark: { barOpacity: 0.97 },
};

export type SpringPreset = {
  damping: number;
  stiffness: number;
  mass: number;
};

/**
 * Shared Reanimated presets. Theme-agnostic (same in light and dark), kept
 * here so every future spring in the app is one of exactly three named
 * feels instead of a hand-tuned one-off — see docs/design-language.md §6.
 */
export const Motion = {
  spring: {
    /** Press feedback: near-rigid, answers the touch immediately. */
    snappy: { damping: 24, stiffness: 380, mass: 0.9 } satisfies SpringPreset,
    /** Content entrances and section transitions. */
    smooth: { damping: 20, stiffness: 180, mass: 1 } satisfies SpringPreset,
    /** Slower, more ceremonial state changes. */
    gentle: { damping: 18, stiffness: 120, mass: 1 } satisfies SpringPreset,
  },
  duration: {
    fast: 120,
    base: 220,
    slow: 420,
  },
} as const;

export type Theme = {
  name: ThemeName;
  isDark: boolean;
  colors: ColorTokens;
  spacing: typeof Spacing;
  radius: typeof Radius;
  borderWidth: typeof BorderWidth;
  typography: typeof Typography;
  /** The iOS-named type scale — see `IOSTypeScale` above. */
  typeScale: typeof IOSTypeScale;
  fontFamily: typeof FontFamily;
  shadows: (typeof shadows)['light'];
  materials: MaterialsTokens;
  motion: typeof Motion;
};

export function buildTheme(name: ThemeName): Theme {
  return {
    name,
    isDark: name === 'dark',
    colors: Colors[name],
    spacing: Spacing,
    radius: Radius,
    borderWidth: BorderWidth,
    typography: Typography,
    typeScale: IOSTypeScale,
    fontFamily: FontFamily,
    shadows: shadows[name],
    materials: materials[name],
    motion: Motion,
  };
}

export const Themes: Record<ThemeName, Theme> = {
  light: buildTheme('light'),
  dark: buildTheme('dark'),
};
