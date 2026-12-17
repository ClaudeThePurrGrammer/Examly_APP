import {
  DEFAULT_MARK_VARIANT,
  markGroupTransform,
  markPivot,
  parseMarkVariant,
} from '@/features/aurey/style-variants';

describe('parseMarkVariant', () => {
  it('keeps a known variant', () => {
    expect(parseMarkVariant('alba')).toBe('alba');
  });

  it('falls back to the default for unknown or missing values', () => {
    expect(parseMarkVariant('nope')).toBe(DEFAULT_MARK_VARIANT);
    expect(parseMarkVariant(null)).toBe(DEFAULT_MARK_VARIANT);
  });
});

describe('mark geometry (board "Personalizza Aurey")', () => {
  it('spins each look around the pivot the board derives from its bounding box', () => {
    const near = (variant: 'filo' | 'scintilla' | 'fumetto' | 'alba', x: number, y: number) => {
      const [px, py] = markPivot(variant);
      expect(px).toBeCloseTo(x, 5);
      expect(py).toBeCloseTo(y, 5);
    };
    near('filo', 46.7, 50);
    near('scintilla', 46, 55);
    near('fumetto', 50, 47);
    near('alba', 50, 64);
  });

  it('keeps the board group transforms verbatim', () => {
    expect(markGroupTransform('filo')).toBe('translate(50 50) scale(1.5) translate(-50 -51.5)');
    expect(markGroupTransform('scintilla')).toBe('translate(46 55) scale(1.45) translate(-53 -48.5)');
    expect(markGroupTransform('fumetto')).toBe('translate(50 47) scale(1.12) translate(-50 -51.5)');
    expect(markGroupTransform('alba')).toBeUndefined();
  });
});
