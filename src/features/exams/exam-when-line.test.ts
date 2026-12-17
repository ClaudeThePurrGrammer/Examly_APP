import { examWhenLine } from '@/features/exams/exam-when-line';

describe('examWhenLine', () => {
  it('names weekday and days left for an upcoming exam', () => {
    expect(examWhenLine('2026-10-29', 26)).toBe('Gio · tra 26 giorni');
  });
  it('uses words for today and tomorrow', () => {
    expect(examWhenLine('2026-10-29', 0)).toBe('Gio · oggi');
    expect(examWhenLine('2026-10-29', 1)).toBe('Gio · domani');
  });
  it('says the date and "passato" for a past exam', () => {
    expect(examWhenLine('2026-09-16', -17)).toBe('Mer 16 settembre · passato');
  });
});
