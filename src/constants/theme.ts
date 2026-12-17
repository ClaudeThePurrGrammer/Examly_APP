/**
 * Examly design system — single source of truth.
 *
 * Brand: premium, minimal, intelligent, focused, quietly bold.
 * Accent is the "maturità" green of the landing page.
 * Light is the default and dominant theme; dark is a deep-forest night
 * interpretation of the same palette, not a generic grey dark mode.
 */

import { Easing } from 'react-native-reanimated';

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
  /** Half-strength accent: the "in corso" mastery tick, between done and not started. */
  accentMid: string;
  /**
   * The "in corso" mastery tick. `accentMid` (0.55) measures 1.97:1 against the
   * empty tick (`border` on `card`); this one is raised until the pair clears
   * the 3:1 non-text contrast of WCAG 1.4.11 (light 0.80 -> 3.23:1, dark 0.70).
   */
  accentTick: string;
  /** Lighter overlay, for a small menu that should not darken the whole page. */
  scrimLight: string;
  /**
   * Solid green behind a filled button. Separate from `accent` because in dark
   * mode `accent` is lightened for text and icons, while filled buttons keep
   * the brand green so white labels on them still read at 6.12:1.
   */
  accentFill: string;
  /** Label/icon color on `accentFill`. */
  onAccentFill: string;
  /**
   * Track of a switched-off Toggle. Not `border`/`muted`: those are tuned for
   * hairlines and washes, and a 51x31 track needs to read as an object. The
   * knob stays white in both themes (`onAccentFill`).
   */
  toggleOff: string;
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
  border: '#e3e9e5',
  textMuted: '#4e6159',
  // Was #7d8f87 (3.1–3.4:1 on card/background/muted — fails WCAG AA's 4.5:1
  // for normal text), then #64726c; deepened once more when `grouped` got
  // its stronger green wash, so it still clears 4.5:1 on *every* surface
  // (worst case now `grouped`, 4.68:1) while staying subtler than
  // `textMuted`.
  textSubtle: '#626f69',
  onAccent: '#fcfcfa',
  // 0.10 / 0.12 as in the v2 boards: accent on this wash measures 5.31:1,
  // warm on its wash 5.15:1.
  accentMuted: '#1e6f4c1a',
  warm: '#9c4a24',
  warmMuted: '#9c4a241f',
  onWarm: '#fcfcfa',
  success: '#1e6f4c',
  warning: '#8a6300',
  danger: '#9f1239',
  scrim: '#10201a52',
  // A full step deeper than `muted`, so a section sitting on `grouped`
  // separates from the page by tone instead of by a hairline.
  grouped: '#eef3ef',
  separator: '#e3e9e5',
  accentMid: '#1e6f4c8c',
  accentTick: '#1e6f4ccc',
  scrimLight: '#071e152e',
  accentFill: '#1e6f4c',
  onAccentFill: '#ffffff',
  // Settings board, switch off.
  toggleOff: '#d3dbd6',
};

// The v2 night palette. `muted` and `textSubtle` are nudged from the board's
// values so every text token clears 4.5:1 on every surface (worst case:
// textSubtle on muted, 5.10:1).
const dark: ColorTokens = {
  background: '#0c1310',
  text: '#e9f1ec',
  accent: '#5fc795',
  muted: '#1d2924',
  card: '#17211c',
  border: '#ffffff14',
  textMuted: '#a3b3ab',
  // Was #75857d (4.12:1 on `muted` — fails WCAG AA's 4.5:1). Lightened to
  // clear 4.5:1 against every dark-theme surface (worst case `muted` at
  // 4.64:1).
  textSubtle: '#8a9a92',
  onAccent: '#0c1310',
  accentMuted: '#5fc79524',
  warm: '#e09468',
  warmMuted: '#e0946824',
  onWarm: '#0c1310',
  success: '#5fc795',
  warning: '#d9b341',
  danger: '#e4849a',
  scrim: '#00000099',
  grouped: '#1d2924',
  separator: '#ffffff14',
  accentMid: '#5fc7958c',
  accentTick: '#5fc795b3',
  scrimLight: '#0000004d',
  accentFill: '#1e6f4c',
  onAccentFill: '#ffffff',
  // The board has no dark value: a step lighter than `muted`/`card` so the
  // track still separates from the page while the white knob keeps its edge.
  toggleOff: '#3a4a43',
};

/**
 * The v2 green surfaces (hero cards, full-screen scenes, Aurey's orb). The
 * same in both themes on purpose: the boards keep the green headers and the
 * white-on-green text unchanged at night. Gradients are drawn with
 * react-native-svg in `components/ui/hero.tsx`; angles are CSS degrees.
 */
export const Hero = {
  card: {
    angle: 145,
    stops: [
      ['0', '#1e6f4c'],
      ['1', '#14513a'],
    ],
  },
  header: {
    angle: 150,
    stops: [
      ['0', '#1e6f4c'],
      ['1', '#14513a'],
    ],
  },
  scene: {
    angle: 160,
    stops: [
      ['0', '#23805a'],
      ['0.38', '#1e6f4c'],
      ['0.78', '#14513a'],
      ['1', '#0f3f2d'],
    ],
  },
  orb: {
    angle: 150,
    stops: [
      ['0', '#34a577'],
      ['0.55', '#1e6f4c'],
      ['1', '#14513a'],
    ],
  },
  haloLight: { color: '#ffffff', opacity: 0.16 },
  haloMint: { color: '#6fcf97', opacity: 0.18 },
  // Personalizza only: a larger, fainter mint glow (radial, fading to 0 at
  // 68%); `size` is the square it is drawn in.
  haloMintSoft: { color: '#78dcaa', opacity: 0.14, size: 340 },
  glassFill: '#ffffff1f',
  glassBorder: '#ffffff33',
  glassHighlight: 'inset 0 1px 0 rgba(255,255,255,0.18)',
  on: '#ffffff',
  // 0.86, not the board's 0.78: at 0.78 secondary text drops to 4.42:1 on
  // the lightest corner of the card (#1e6f4c); 0.86 measures 5.00:1.
  onMuted: '#ffffffdb',
  // "giorni" next to the countdown; the board's 0.9, large text.
  onSoft: '#ffffffe6',
  track: '#ffffff33',
  divider: '#ffffff2e',
  button: '#ffffff',
  onButton: '#14513a',
  /** The secondary pill on green ("Fai il quiz" in the topic header). */
  ghostFill: '#ffffff24',
  ghostBorder: '#ffffff47',
  /** Fixed back / menu button over a green detail header (board: blur 12, none in RN). */
  backOnHeader: '#10201a47',
  /** Same base as `backOnHeader`, 0.72: the pressed / over-busy-image state. */
  backOnHeaderStrong: '#10201ab8',
  /** Profile's book relief: a dark line offset down, a light one offset up. */
  embossDark: '#06201657',
  embossLight: '#ffffff33',
  /**
   * White bars on green (Progressi's level distribution). `barOnHero` is the
   * mid-strength bar; `barOnHeroMuted` is the 0.38 the board uses to dim the
   * unselected levels.
   */
  barOnHero: '#ffffff9e',
  barOnHeroMuted: '#ffffff61',
  // The 0.30 bar of the progress distribution, between `barOnHeroMuted` and `barOnHero`.
  barOnHeroSoft: '#ffffff4d',
  // The selected day's bar in Calendario's route: the board's white at 0.95.
  barOnHeroSelected: '#fffffff2',
  // Loading skeletons on green: the board uses 0.22 for the main blocks and 0.16
  // for the secondary ones, both white so they read on every corner of the gradient.
  skeleton: '#ffffff38',
  skeletonSoft: '#ffffff29',
  // Onboarding's step segments are drawn on a stronger track than `track` (0.20).
  trackStrong: '#ffffff47',
  // "Sei pronto" check badge and Aurey's orb, white washes over the scene.
  badgeFill: '#ffffff29',
  badgeBorder: '#ffffff66',
  badgeHalo: '#ffffff4d',
  orbBorder: '#ffffff6b',
  rippleBorder: '#ffffff66',
  // Tile of a large list row (tile lg) and the rhythm card: same 160deg family as the scene.
  tile: {
    angle: 160,
    stops: [
      ['0', '#23805a'],
      ['1', '#14513a'],
    ],
  },
  rhythm: {
    angle: 160,
    stops: [
      ['0', '#23805a'],
      ['0.45', '#1e6f4c'],
      ['1', '#14513a'],
    ],
  },
  /**
   * Halo layouts of the onboarding scenes, read off the boards. Each entry is a
   * square `size` anchored by two edges; `stop` is where the radial fades to 0
   * (CSS `circle`, so the radius is the half-diagonal, see `Halo` in hero.tsx).
   * `mint` is rgb(52,165,119), the orb's lightest stop.
   */
  halos: {
    // Steps 2, 3 and 5.
    light: [{ size: 380, top: -130, right: -110, color: '#ffffff', opacity: 0.18, stop: 0.68 }],
    // Step 4.
    aurey: [
      { size: 380, top: -130, right: -110, color: '#ffffff', opacity: 0.18, stop: 0.68 },
      { size: 340, bottom: -150, left: -130, color: '#34a577', opacity: 0.38, stop: 0.7 },
    ],
    // Step 1.
    welcome: [
      { size: 420, top: -140, right: -120, color: '#ffffff', opacity: 0.2, stop: 0.68 },
      { size: 360, bottom: -160, left: -140, color: '#34a577', opacity: 0.35, stop: 0.7 },
    ],
    // Step 5's closing stage.
    finale: [{ size: 420, top: -140, right: -120, color: '#ffffff', opacity: 0.2, stop: 0.68 }],
  },
} as const satisfies Record<string, unknown>;

/**
 * Fixed colors of the Chiaro / Scuro / Automatico mini-previews in
 * Impostazioni. Not per theme: each preview shows *its own* theme's paper, so
 * it must look the same whichever theme the app is in.
 */
export const ThemePreview = {
  light: { paper: '#fbfcfa', line: '#dfe6e1' },
  dark: { paper: '#10201a', line: 'rgba(255,255,255,0.22)' },
  auto: { paper: 'linear-gradient(90deg,#fbfcfa 50%,#10201a 50%)', line: 'rgba(128,140,134,0.45)' },
  // RN has no hard-stop CSS gradient: "Automatico" is drawn as two halves, light | dark.
  autoHalves: { left: '#fbfcfa', right: '#10201a', line: '#808c8673' },
  bar: '#1e6f4c',
  /** 1 pt edge of every preview. */
  border: '#10201a14',
  /** Tile shadows: lifted when selected, a whisper otherwise. */
  shadowOn: '0 10px 22px -12px rgba(20,81,58,0.5)',
  shadowOff: '0 2px 8px rgba(16,32,26,0.04)',
} as const;

export type GradientToken = { angle: number; stops: readonly (readonly [string, string])[] };

/**
 * v2 shadows, written as CSS `boxShadow` strings (RN 0.86, New Architecture)
 * so they match the boards exactly, negative spread included. `shadows`
 * below stays for the screens not yet moved to v2.
 */
export const Elevation = {
  card: '0 4px 14px rgba(16,32,26,0.06)',
  heroCard: '0 12px 28px -6px rgba(30,111,76,0.32)',
  hero: '0 14px 30px -12px rgba(20,81,58,0.55)',
  tabBar: '0 10px 28px -4px rgba(16,32,26,0.12)',
  orb: 'inset 0 1px 0 rgba(255,255,255,0.3), 0 8px 18px -8px rgba(20,81,58,0.5)',
  primary: '0 10px 24px -10px rgba(20,81,58,0.6)',
  onHeroButton: '0 10px 24px -10px rgba(0,0,0,0.35)',
  onSceneButton: '0 14px 30px -12px rgba(0,0,0,0.45)',
  sheet: '0 -16px 44px rgba(7,30,21,0.3)',
  sheetSoft: '0 -12px 40px rgba(16,32,26,0.16)',
  menu: '0 18px 40px -12px rgba(16,32,26,0.35)',
  /** Toggle knob (Impostazioni board). */
  knob: '0 2px 5px rgba(16,32,26,0.25)',
  /** Aurey's 112 pt mark in the onboarding, and the 62 pt orb button next to the panel. */
  orbMark: 'inset 0 1.5px 0 rgba(255,255,255,0.4), 0 22px 44px -14px rgba(7,30,21,0.55)',
  orbPanel: 'inset 0 1.5px 0 rgba(255,255,255,0.35), 0 12px 26px -8px rgba(20,81,58,0.6)',
  /** Rhythm card of the onboarding summary. */
  rhythm: '0 16px 32px -16px rgba(20,81,58,0.6)',
  /** Profile's stat capsule: long soft shadow that sits under the card. */
  capsule: '0 14px 30px -14px rgba(16,32,26,0.22)',
  /** Impostazioni's 44 pt account monogram. */
  avatar: '0 8px 18px -10px rgba(20,81,58,0.6)',
} as const;

export const Colors: Record<ThemeName, ColorTokens> = { light, dark };

/**
 * The tactile layer: chunky controls with a solid edge under their face that sink when pressed (the study
 * path's nodes, the buttons and tiles of the step flows). A filled face is `accentFill` in both themes and
 * its edge is the darkest stop of the hero scene. The neutral parts get solids of their own: `border` is a
 * translucent hairline at night, and an edge has to read as an object, not as a line.
 */
export type TactileTokens = {
  /** Edge under an `accentFill` face. */
  fillEdge: string;
  /** A node or button that is not reached yet, or a disabled call to action. */
  idleFace: string;
  idleEdge: string;
  /** A topic that was begun but is not solid yet. */
  startedFace: string;
  startedEdge: string;
  /** Edge under a white choice tile. */
  tileEdge: string;
  /** The chosen tile. */
  selectedFace: string;
  selectedEdge: string;
  /** Panel that confirms a step ("Ho trovato 12 argomenti"). */
  goodFill: string;
  /** Edge under a white button that sits on a green `accentFill` surface (the stage banner's guide button). */
  onFillEdge: string;
};

const tactileLight: TactileTokens = {
  fillEdge: '#0f3f2d',
  idleFace: '#e6ede8',
  idleEdge: '#cbd6cf',
  startedFace: '#d4e9dc',
  startedEdge: '#b4d3c1',
  tileEdge: '#d3dcd6',
  selectedFace: '#e6f3ec',
  selectedEdge: '#9fcab3',
  goodFill: '#e3f3ea',
  onFillEdge: '#b7d0c2',
};

const tactileDark: TactileTokens = {
  fillEdge: '#0f3f2d',
  idleFace: '#25342d',
  idleEdge: '#141f1a',
  startedFace: '#1f3d30',
  startedEdge: '#122a20',
  // Lighter than the card, not darker: on the near-black page a dark ledge would vanish, a light
  // one reads as the outline Duolingo-style tiles carry in the dark theme.
  tileEdge: '#2c3d35',
  selectedFace: '#1b3a2d',
  selectedEdge: '#2f7d5b',
  goodFill: '#15382a',
  onFillEdge: '#b7d0c2',
};

export const Tactile: Record<ThemeName, TactileTokens> = { light: tactileLight, dark: tactileDark };

/** 4-based spacing scale. Generous whitespace, no ad-hoc values. */
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  '2xl': 32,
  '3xl': 48,
  /** Gap between the stacked sections of the v2 tab roots (Home, Esami). */
  section: 14,
  /**
   * Horizontal screen margin of the onboarding steps. The 4-based scale has
   * no 20, and the boards use exactly 20 for the step header, body and footer.
   */
  gutter: 20,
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
  /** The 46×46 exam date box and Aurey's sheet icon. */
  dateBox: 12,
  /** Bottom corners of the green detail headers. */
  hero: 32,
  heroScene: 36,
  /** Aurey's orb menu, and the onboarding option groups (`Panel`). */
  menu: 22,
  /** Onboarding's large content cards: Panel in Aurey, summary, rhythm card. */
  panel: 24,
  /** The small corner of a chat bubble on the speaker's side. */
  bubbleTail: 6,
  /** Streak bars. */
  bar: 4,
} as const;

/** Hairline borders — the structure of the UI comes from lines, not shadows. */
export const BorderWidth = {
  hairline: 1,
  /** Selected/outlined controls of the onboarding boards (radio, chips, orb rings). */
  medium: 1.5,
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

const v2 = (fontFamily: string, fontSize: number, lineHeight: number, letterSpacing = 0): TypeToken => ({
  fontFamily,
  fontSize,
  lineHeight,
  letterSpacing,
});

/**
 * The v2 type scale (DESIGN-SPEC §1.4), kept apart from `Typography` so the
 * screens not yet moved to v2 don't shift. letterSpacing is the boards' em
 * value times the font size.
 */
export const TypeV2 = {
  countdown: v2(FontFamily.bold, 76, 80, -4.94),
  // Session dial: the board sets 64/68 semibold, -0.04em; the 76/80 hero token is too wide inside the arc.
  dialCountdown: v2(FontFamily.semibold, 64, 68, -2.56),
  bigStat: v2(FontFamily.bold, 44, 48, -3.08),
  heroDays: v2(FontFamily.semibold, 34, 38, -1.02),
  pageTitle: v2(FontFamily.semibold, 28, 34, -0.7),
  sceneTitle: v2(FontFamily.semibold, 26, 32, -0.65),
  cardTitle: v2(FontFamily.semibold, 22, 27, -0.44),
  metric: v2(FontFamily.semibold, 20, 24, -0.4),
  sheetTitle: v2(FontFamily.semibold, 18, 22, -0.27),
  rowTitle: v2(FontFamily.semibold, 15, 18, -0.15),
  button: v2(FontFamily.semibold, 16, 20),
  body: v2(FontFamily.regular, 15, 22),
  eyebrow: v2(FontFamily.medium, 13, 16),
  meta: v2(FontFamily.regular, 12, 15),
  metaLabel: v2(FontFamily.medium, 12, 15),
  sectionLabel: v2(FontFamily.medium, 11, 14, 0.66),
  dateDay: v2(FontFamily.bold, 17, 19),
  dateMonth: v2(FontFamily.semibold, 10, 11, 0.4),
  settingsTitle: v2(FontFamily.semibold, 32, 38, -0.96),
  // Tiny inline chart text. Calendario's streak flags are 10/14 bold, so the
  // line is 14 (it was 11, the date-month's) and the weight follows the board.
  micro: v2(FontFamily.bold, 10, 14),
  // Onboarding steps: title on the green header (30/36, step 5 is 34/40) and
  // its "Passo n di 5" eyebrow, tracked +0.1em unlike `sectionLabel`'s 0.06em.
  stepTitle: v2(FontFamily.semibold, 30, 36, -0.9),
  stepTitleLarge: v2(FontFamily.semibold, 34, 40, -1.02),
  stepEyebrow: v2(FontFamily.semibold, 11, 14, 1.1),
  // Secondary copy under a title or inside a card: smaller than `body` and
  // set on a tighter 20/18 line than the 22 of the 15 pt body.
  bodySmall: v2(FontFamily.regular, 14, 20),
  bodyCompact: v2(FontFamily.regular, 15, 20),
  footnote: v2(FontFamily.regular, 13, 18),
  // Subtitle under a scene title: one step up from `body`, taller line.
  lead: v2(FontFamily.regular, 16, 23),
  // Title of a selectable row (radio option, editor row).
  choiceTitle: v2(FontFamily.semibold, 16, 20, -0.16),
  // Aurey's fullscreen header title (board "Aurey"): 24/30, -0.025em.
  aureyTitle: v2(FontFamily.semibold, 24, 30, -0.6),
  // Text inside a chat bubble the student or a failed turn writes: 16/22.
  bubble: v2(FontFamily.regular, 16, 22),
  // Calendario's route: the date number under a bar (9/11), and the 17 pt
  // heading of the route card and of the free-day card (17/21, -0.015em).
  microSmall: v2(FontFamily.medium, 9, 11),
  cardHeading: v2(FontFamily.semibold, 17, 21, -0.255),
} as const;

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

export type SettleSpring = { duration: number; dampingRatio: number; overshootClamping?: boolean };

/** Aurey's orb and quick-sheet measures. Imported directly, like `FontFamily`. */
export const AureyMetrics = {
  orb: 48,
  orbMark: 26,
  orbGap: 12,
  orbHitSlop: 4,
  orbRing: 56,
  orbRingRadius: 26.5,
  orbRingStroke: 3,
  orbDot: 12,
  sheetHalfRatio: 0.62,
  sheetHalfMax: 560,
  sheetFullRatio: 0.92,
  sheetOverscan: 80,
  rubberDimension: 160,
  rubberConstant: 0.55,
  dismissVelocity: 800,
  expandVelocity: -700,
  throwSeconds: 0.12,
  dragZone: 44,
  headerTile: 36,
  headerTileMark: 24,
  expandButton: 40,
  composerMin: 54,
  sendButton: 42,
} as const;

/**
 * Colours a student can give their profile picture. Each is a 145deg gradient
 * like the hero cards, identical in light and dark (it sits on the green
 * header either way). The lighter stop keeps white text above 4:1, which is
 * enough for the large initials / symbol drawn on it. The default (no choice)
 * is the translucent glass of the header, so the green itself is not offered.
 */
export const AvatarPalette = [
  { id: 'menta', label: 'Menta', from: '#228059', to: '#176b49' },
  { id: 'oceano', label: 'Oceano', from: '#2f6f8f', to: '#1f4d66' },
  { id: 'indaco', label: 'Indaco', from: '#5a5fc4', to: '#3f4399' },
  { id: 'viola', label: 'Viola', from: '#8a5bb8', to: '#633d8c' },
  { id: 'rosa', label: 'Rosa', from: '#b04a73', to: '#8a3556' },
  { id: 'corallo', label: 'Corallo', from: '#c75d38', to: '#9c4a24' },
  { id: 'ambra', label: 'Ambra', from: '#a8730f', to: '#7d5409' },
  { id: 'grafite', label: 'Grafite', from: '#4a5750', to: '#2c3530' },
] as const;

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
    /** v2 scale: press-out, colour swaps, menus, sheets, entrances. */
    press: 160,
    menu: 240,
    pill: 300,
    sheet: 420,
    rise: 560,
    /** Reduced-motion stand-in for any entrance: a short linear fade. */
    reduced: 150,
    /** Aurey's orb and quick sheet (docs/revamp/AUREY-QUICK.md §4). */
    pressIn: 100,
    holdDelay: 120,
    hold: 450,
    sheetOpen: 400,
    sheetClose: 260,
    reveal: 320,
    revealBase: 110,
    stagger: 40,
    leave: 140,
    halo: 1800,
    typing: 1200,
  },
  /** `withSpring` in Apple's designer form, for settles that carry a finger's velocity. */
  settle: {
    detent: { duration: 320, dampingRatio: 0.82 } satisfies SettleSpring,
    dismiss: { duration: 300, dampingRatio: 1, overshootClamping: true } satisfies SettleSpring,
  },
  /** The v2 curves. Never a bounce: everything leaves fast and settles. */
  easing: {
    out: Easing.bezier(0.22, 1, 0.36, 1),
    press: Easing.bezier(0.23, 1, 0.32, 1),
    drawer: Easing.bezier(0.32, 0.72, 0, 1),
    breath: Easing.inOut(Easing.ease),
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
  hero: typeof Hero;
  elevation: typeof Elevation;
  themePreview: typeof ThemePreview;
  typeV2: typeof TypeV2;
  tactile: TactileTokens;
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
    hero: Hero,
    elevation: Elevation,
    themePreview: ThemePreview,
    typeV2: TypeV2,
    tactile: Tactile[name],
  };
}

export const Themes: Record<ThemeName, Theme> = {
  light: buildTheme('light'),
  dark: buildTheme('dark'),
};
