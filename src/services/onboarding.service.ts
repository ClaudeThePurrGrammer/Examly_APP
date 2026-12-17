import { removeAvatarPhoto } from '@/features/profile/avatar-photo';
import { clearAICache } from '@/services/ai-cache.service';
import {
  DEFAULT_PREFERENCES,
  buildDemoLessons,
  buildDemoSemester,
  buildDemoTasks,
  buildDemoTopics,
} from '@/services/demo-data';
import { saveLessons } from '@/services/lessons.service';
import { queueProfilePush } from '@/services/profile-sync.service';
import { savePreferences } from '@/services/preferences.service';
import { getProfile, saveSemester } from '@/services/semester.service';
import { StorageKeys, clearAll, readJSON, writeJSON } from '@/services/storage';
import { saveTasks } from '@/services/tasks.service';
import { ensureTopicsForExams, saveTopics } from '@/services/topics.service';
import type { SemesterSetup, StudyPreferences } from '@/types';

/** Owns the "has this student finished onboarding?" flag and its completion. */

export async function isOnboardingCompleted(): Promise<boolean> {
  return readJSON<boolean>(StorageKeys.onboardingCompleted, false);
}

export type CompleteOnboardingInput = {
  setup: SemesterSetup;
  preferences: StudyPreferences;
};

/**
 * Persists everything the onboarding collected and marks it done.
 *
 * If the student skipped data entry — no courses and no exams — the demo
 * semester is written instead, so the app is never empty on first open and
 * the Home screen has something real to plan against.
 */
export async function completeOnboarding({
  setup,
  preferences,
}: CompleteOnboardingInput): Promise<{ usedDemoData: boolean }> {
  const hasRealData = setup.courses.length > 0 || setup.exams.length > 0;

  const finalSetup: SemesterSetup = hasRealData
    ? setup
    : {
        // Keep whatever identity the student did type, fall back for the rest.
        ...buildDemoSemester(),
        profile: {
          ...buildDemoSemester().profile,
          ...Object.fromEntries(Object.entries(setup.profile).filter(([, v]) => v !== '')),
        },
      };

  await saveSemester(finalSetup);
  await savePreferences(preferences);

  // Demo semester ships with real, uneven mastery per topic plus a sample
  // timetable and a couple of personal tasks; real exams get a generic
  // starter topic breakdown and an empty calendar to build up themselves.
  if (hasRealData) {
    await ensureTopicsForExams(finalSetup.exams);
  } else {
    await saveTopics(buildDemoTopics());
    await saveLessons(buildDemoLessons());
    await saveTasks(buildDemoTasks());
  }

  // The flag goes last: if anything above throws, onboarding is shown again
  // rather than leaving the student on an empty Home.
  await writeJSON(StorageKeys.onboardingCompleted, true);
  queueProfilePush();

  return { usedDemoData: !hasRealData };
}

export const EMPTY_SETUP: SemesterSetup = {
  profile: { name: '', university: '', degree: '' },
  courses: [],
  exams: [],
  deadlines: [],
};

export const INITIAL_PREFERENCES: StudyPreferences = DEFAULT_PREFERENCES;

/** Wipes everything and sends the student back through onboarding. */
export async function resetOnboarding(): Promise<void> {
  // The photo is a file, not a storage key: clearAll() would leave it behind.
  try {
    removeAvatarPhoto((await getProfile()).avatar?.photo);
  } catch {
    // An unreadable profile has no photo to find; the wipe goes on.
  }
  await clearAll();
  await clearAICache();
}
