import type { Topic } from '@/types';

/** Placeholder topics every exam starts with (see topics.service); a programme replaces them. */
export const STARTER_TITLES = ['Fondamenti', 'Esercitazioni', 'Approfondimento', 'Ripasso generale'];

export function isUntouchedStarter(topic: Pick<Topic, 'title' | 'mastery' | 'notes'>): boolean {
  return STARTER_TITLES.includes(topic.title) && topic.mastery === 0 && topic.notes.trim() === '';
}

/** Relative weights (sum 1) from hour estimates, so longer topics weigh more in the plan's priority. */
export function weightsFromHours(hours: number[]): number[] {
  const total = hours.reduce((sum, h) => sum + h, 0);
  if (hours.length === 0) return [];
  return hours.map((h) => (total > 0 ? h / total : 1 / hours.length));
}

export type WorkloadBalance = 'ok' | 'tight' | 'short' | 'unknown';

export type WorkloadSummary = {
  totalHours: number;
  /** Hours the student can give to this exam if everything they have goes to it. */
  availableHours: number | null;
  balance: WorkloadBalance;
  /** Minutes a study day would need to fit the programme; null without a date. */
  minutesPerDayNeeded: number | null;
};

/**
 * How the programme's hours compare with the time left. `dailyMinutes` is the
 * student's budget on a study day and `studyDaysPerWeek` how many of them
 * there are. It assumes all of that time goes to this one exam, which is
 * optimistic when several exams are open: the copy says so.
 */
export function summarizeWorkload(input: {
  totalHours: number;
  daysLeft: number | null;
  dailyMinutes: number;
  studyDaysPerWeek: number;
}): WorkloadSummary {
  const totalHours = Math.round(input.totalHours * 2) / 2;
  if (input.daysLeft === null || input.daysLeft <= 0 || input.dailyMinutes <= 0) {
    return { totalHours, availableHours: null, balance: 'unknown', minutesPerDayNeeded: null };
  }
  const studyDays = (input.daysLeft * Math.min(7, Math.max(1, input.studyDaysPerWeek))) / 7;
  const availableHours = Math.round(((studyDays * input.dailyMinutes) / 60) * 2) / 2;
  const minutesPerDayNeeded = Math.ceil((totalHours * 60) / studyDays / 5) * 5;
  const balance: WorkloadBalance =
    totalHours > availableHours ? 'short' : totalHours > availableHours * 0.8 ? 'tight' : 'ok';
  return { totalHours, availableHours, balance, minutesPerDayNeeded };
}

export function formatHours(hours: number): string {
  const text = Number.isInteger(hours) ? String(hours) : hours.toFixed(1).replace('.', ',');
  return `${text} h`;
}

export function workloadMessage(summary: WorkloadSummary, daysLeft: number | null): string {
  const total = formatHours(summary.totalHours);
  if (summary.balance === 'unknown' || summary.availableHours === null) {
    return `Servono circa ${total} di studio in tutto.`;
  }
  const available = formatHours(summary.availableHours);
  if (summary.balance === 'short') {
    return `Non basta il tempo: servono circa ${total} e al tuo ritmo ne hai ${available} (${daysLeft} giorni). Per starci servirebbero circa ${summary.minutesPerDayNeeded} minuti per ogni giorno di studio.`;
  }
  if (summary.balance === 'tight') {
    return `Margine stretto: servono circa ${total} e al tuo ritmo ne hai ${available}.`;
  }
  return `Hai tempo: servono circa ${total} e al tuo ritmo ne hai ${available}.`;
}
