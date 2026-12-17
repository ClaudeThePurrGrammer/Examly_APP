import { counterLabel, materialPreview, materialTitle } from '@/features/materials/materials-copy';

describe('materials copy helpers', () => {
  it('uses the first non-empty line, capped at 80 characters, as the title', () => {
    expect(materialTitle('\n  Prima riga  \nseconda')).toBe('Prima riga');
    expect(materialTitle('x'.repeat(120))).toHaveLength(80);
  });

  it('collapses whitespace in the preview', () => {
    expect(materialPreview('  a\n\n b   c ')).toBe('a b c');
  });

  it('words the counter by length', () => {
    expect(counterLabel(0)).toBe('Nessun testo');
    expect(counterLabel(5)).toBe('5 caratteri · ne servono almeno 20');
    expect(counterLabel(20)).toBe('20 caratteri · pronto');
  });
});
