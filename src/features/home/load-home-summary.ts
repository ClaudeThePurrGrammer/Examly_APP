import { getMaterials } from '@/services/materials.service';
import { getPreferences } from '@/services/preferences.service';
import { getExams } from '@/services/semester.service';
import { getSessions } from '@/services/sessions.service';
import { getTopics } from '@/services/topics.service';
import type { ISODate } from '@/types';
import { toISODate } from '@/utils/date';

import { summarizeHome, type HomeSummary } from './home-summary';

/**
 * Storage side of `home-summary.ts`, kept apart so the pure functions can be
 * tested without AsyncStorage. Read-only: call it after `useHomeData` has run
 * `ensureTopicsForExams` and the overdue sweep, or topics may be missing.
 */
export async function loadHomeSummary(today: ISODate = toISODate(new Date())): Promise<HomeSummary> {
  const [exams, topics, sessions, materials, preferences] = await Promise.all([
    getExams(),
    getTopics(),
    getSessions(),
    getMaterials(),
    getPreferences(),
  ]);
  return summarizeHome({ exams, topics, sessions, materials, dailyMinutes: preferences.dailyMinutes }, today);
}
