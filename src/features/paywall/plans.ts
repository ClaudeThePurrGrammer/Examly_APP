import { FREE_DAILY_MESSAGE_LIMIT } from '@/features/aurey/aurey-quota';

/**
 * What Free and Pro include, and what Pro costs. Pure data and arithmetic, so
 * the numbers live in one place and can be tested.
 *
 * Prices and limits are the PROPOSAL agreed for the first release, not
 * something a store or the server enforces yet: there is no billing in the app
 * (see `paywall.tsx`) and the server still uses its own daily limits. Change
 * them here and the paywall follows.
 */

export type PlanId = 'free' | 'pro';
export type BillingPeriod = 'monthly' | 'yearly';

/** Until accounts and billing exist everyone is on Free. */
export const CURRENT_PLAN: PlanId = 'free';

export const MONTHLY_PRICE = 4.99;
export const YEARLY_PRICE = 35.99;

/** Exams a Free student can ever create (a lifetime count, not what is in the list now). */
export const FREE_EXAM_LIMIT = 3;
export const FREE_MESSAGES_PER_DAY = FREE_DAILY_MESSAGE_LIMIT;
export const PRO_MESSAGES_PER_DAY = 100;
/** Answers from the stronger model that Pro gets each day. */
export const PRO_DEEP_REQUESTS_PER_DAY = 5;

/** "4,99 €": comma decimals and the euro after the number, as Italian prices read. */
export function formatEuro(amount: number): string {
  return `${amount.toFixed(2).replace('.', ',')} €`;
}

/** What one month costs on the yearly plan. */
export function yearlyPerMonth(): number {
  return YEARLY_PRICE / 12;
}

/** How much cheaper the yearly plan is than twelve monthly payments, as a whole percent. */
export function yearlySavingPercent(): number {
  return Math.round((1 - YEARLY_PRICE / (MONTHLY_PRICE * 12)) * 100);
}

export type ComparisonRow = { label: string; free: string; pro: string };

export const COMPARISON: readonly ComparisonRow[] = [
  { label: 'Esami', free: `${FREE_EXAM_LIMIT} in tutto`, pro: 'Illimitati' },
  {
    label: 'Messaggi ad Aurey al giorno',
    free: String(FREE_MESSAGES_PER_DAY),
    pro: String(PRO_MESSAGES_PER_DAY),
  },
  {
    label: 'Risposte con il modello migliore',
    free: '—',
    pro: `${PRO_DEEP_REQUESTS_PER_DAY} al giorno`,
  },
  { label: 'Analisi dei materiali', free: 'Base', pro: 'Estesa' },
];

/** The lines of the monthly card on the paywall: Pro itself, in the numbers above. */
export const MONTHLY_HIGHLIGHTS: readonly string[] = [
  'Esami illimitati',
  `${PRO_MESSAGES_PER_DAY} messaggi ad Aurey al giorno`,
  `${PRO_DEEP_REQUESTS_PER_DAY} risposte al giorno con il modello migliore`,
  'Analisi estesa dei materiali',
];

/** The lines of the yearly card: the same plan, and what paying once a year changes. */
export function yearlyHighlights(): string[] {
  return [
    'Tutto il piano mensile',
    `${formatEuro(YEARLY_PRICE)} l’anno`,
    `Risparmi il ${yearlySavingPercent()}% sul mensile`,
  ];
}

export type ProFeatureId = 'best-model' | 'deep-materials' | 'unlimited-exams';

/**
 * The Pro features the account menu lists, each one a door to the paywall. The titles are the
 * ones chosen for the menu, word for word.
 */
export const PRO_FEATURES: readonly { id: ProFeatureId; title: string }[] = [
  { id: 'best-model', title: 'Modello migliore di Aurey' },
  { id: 'deep-materials', title: 'Analisi estesa materiali' },
  { id: 'unlimited-exams', title: 'Esami illimitati' },
];

export const BENEFITS: readonly { title: string; body: string }[] = [
  {
    title: 'Esami senza limite',
    body: 'Aggiungi tutti gli esami del tuo percorso, anche dopo averne tolto qualcuno.',
  },
  {
    title: 'Più Aurey ogni giorno',
    body: 'Molti più messaggi, per studiare con lei senza contare le domande.',
  },
  {
    title: 'Il modello migliore, quando serve',
    body: 'Per le domande difficili Aurey usa un modello più capace e ragiona più a fondo.',
  },
  { title: 'Materiali più grandi', body: 'Analisi più lunghe e dettagliate dei tuoi appunti.' },
];
