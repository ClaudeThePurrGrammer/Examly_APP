import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { loadHomeSummary } from '@/features/home/load-home-summary';
import type { HomeSummary } from '@/features/home/home-summary';
import { getExams, getProfile, isSemesterEmpty } from '@/services/semester.service';
import { autoRescheduleOverdueSessions } from '@/services/sessions.service';
import { ensureTopicsForExams } from '@/services/topics.service';
import type { StudentProfile } from '@/types';
import { toISODate } from '@/utils/date';

export type HomeData = {
  loading: boolean;
  empty: boolean;
  error: boolean;
  reload: () => Promise<void>;
  profile: StudentProfile;
  summary: HomeSummary | null;
};

const EMPTY_PROFILE: StudentProfile = { name: '', university: '', degree: '' };

/**
 * Loads everything Home v2 shows. The numbers come from `loadHomeSummary`
 * (pure logic in `home-summary.ts`); this hook only runs the two writes that
 * have to happen first — the overdue-session sweep and the topic backfill —
 * and reloads whenever Home regains focus, so returning from any "Aggiungi…"
 * flow shows the latest data.
 */
export function useHomeData(): HomeData {
  const [loading, setLoading] = useState(true);
  const [empty, setEmpty] = useState(false);
  const [error, setError] = useState(false);
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [summary, setSummary] = useState<HomeSummary | null>(null);

  const load = useCallback(async () => {
    try {
      const today = toISODate(new Date());
      // Quietly resolves any session whose day has already passed — the
      // plan never goes stale just because the app wasn't opened that day.
      await autoRescheduleOverdueSessions(today);

      const [nextProfile, exams, semesterEmpty] = await Promise.all([
        getProfile(),
        getExams(),
        isSemesterEmpty(),
      ]);
      setProfile(nextProfile);

      if (semesterEmpty) {
        setSummary(null);
        setEmpty(true);
        setError(false);
        return;
      }

      // Must run before the summary: it reads topics straight from storage.
      await ensureTopicsForExams(exams);
      setSummary(await loadHomeSummary(today));
      setEmpty(false);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return { loading, empty, error, reload: load, profile, summary };
}
