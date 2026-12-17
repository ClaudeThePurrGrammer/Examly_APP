import { Colors, Elevation, Hero, TypeV2 } from '@/constants/theme';

// theme.ts only needs Easing from reanimated; the native worklets runtime does not load under jest.
jest.mock('react-native-reanimated', () => ({
  Easing: { bezier: () => ({}), inOut: () => ({}), ease: {} },
}));

// Values here were read off docs/design-v2/artifact/*.dc.html or measured; a
// change must be a decision, not a drift.

type RGB = [number, number, number];
const rgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
const alpha = (hex: string) => (hex.length === 9 ? parseInt(hex.slice(7, 9), 16) / 255 : 1);
const over = (fg: string, bg: RGB): RGB => {
  const a = alpha(fg);
  return rgb(fg).map((v, i) => v * a + bg[i] * (1 - a)) as RGB;
};
const lum = (c: RGB) => {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: RGB, b: RGB) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('theme conformance', () => {
  it('keeps hero.onMuted at 4.5:1 on both ends of the green', () => {
    for (const bg of ['#1e6f4c', '#14513a']) {
      expect(contrast(over(Hero.onMuted, rgb(bg)), rgb(bg))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps the "in corso" tick at 3:1 against the empty tick, light and dark', () => {
    for (const theme of ['light', 'dark'] as const) {
      const c = Colors[theme];
      const empty = over(c.border, rgb(c.card));
      expect(contrast(over(c.accentTick, rgb(c.card)), empty)).toBeGreaterThanOrEqual(3);
    }
  });

  it('pins the title scales of the boards', () => {
    expect(TypeV2.pageTitle).toMatchObject({ fontSize: 28, lineHeight: 34, letterSpacing: -0.7 });
    expect(TypeV2.settingsTitle).toMatchObject({ fontSize: 32, lineHeight: 38, letterSpacing: -0.96 });
    expect(TypeV2.micro).toMatchObject({ fontSize: 10, lineHeight: 14 });
  });

  it('pins elevations and the new hero tokens', () => {
    expect(Elevation.primary).toBe('0 10px 24px -10px rgba(20,81,58,0.6)');
    expect(Elevation.knob).toBe('0 2px 5px rgba(16,32,26,0.25)');
    expect(Elevation.rhythm).toBe('0 16px 32px -16px rgba(20,81,58,0.6)');
    expect(Hero.skeleton).toBe('#ffffff38');
    expect(Hero.track).toBe('#ffffff33');
    expect(Hero.rhythm.stops[1]).toEqual(['0.45', '#1e6f4c']);
    expect(Hero.halos.aurey[1]).toMatchObject({ size: 340, color: '#34a577', opacity: 0.38, stop: 0.7 });
    expect(Hero.halos.finale).toHaveLength(1);
  });
});
