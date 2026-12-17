import {
  FREE_EXAM_LIMIT,
  MONTHLY_HIGHLIGHTS,
  MONTHLY_PRICE,
  PRO_DEEP_REQUESTS_PER_DAY,
  PRO_FEATURES,
  PRO_MESSAGES_PER_DAY,
  YEARLY_PRICE,
  formatEuro,
  yearlyHighlights,
  yearlyPerMonth,
  yearlySavingPercent,
} from '@/features/paywall/plans';

describe('plans', () => {
  it('formats prices the Italian way', () => {
    expect(formatEuro(4.99)).toBe('4,99 €');
    expect(formatEuro(35.99)).toBe('35,99 €');
    expect(formatEuro(3)).toBe('3,00 €');
  });

  it('computes the yearly price per month', () => {
    expect(formatEuro(yearlyPerMonth())).toBe('3,00 €');
  });

  it('says the yearly plan saves about 40% over twelve months', () => {
    expect(yearlySavingPercent()).toBe(40);
    expect(YEARLY_PRICE).toBeLessThan(MONTHLY_PRICE * 12);
  });

  it('builds the plan cards from the same numbers as the comparison', () => {
    expect(MONTHLY_HIGHLIGHTS).toContain(`${PRO_MESSAGES_PER_DAY} messaggi ad Aurey al giorno`);
    expect(MONTHLY_HIGHLIGHTS).toContain(
      `${PRO_DEEP_REQUESTS_PER_DAY} risposte al giorno con il modello migliore`,
    );
    expect(yearlyHighlights()).toEqual([
      'Tutto il piano mensile',
      '35,99 € l’anno',
      'Risparmi il 40% sul mensile',
    ]);
    expect(FREE_EXAM_LIMIT).toBe(3);
  });

  it('lists the three Pro features of the account menu, titles unchanged', () => {
    expect(PRO_FEATURES.map((feature) => feature.title)).toEqual([
      'Modello migliore di Aurey',
      'Analisi estesa materiali',
      'Esami illimitati',
    ]);
    expect(new Set(PRO_FEATURES.map((feature) => feature.id)).size).toBe(PRO_FEATURES.length);
  });
});
