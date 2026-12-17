import { removeAvatarPhoto } from '@/features/profile/avatar-photo';
import { clearAICache } from '@/services/ai-cache.service';
import { pushData, resetDataSync, syncDataOnSignIn } from '@/services/data-sync.service';
import { supabase } from '@/services/supabase';
import { fromRow, toRow, type LocalProfileState, type ProfileRow } from '@/services/profile-sync-logic';
import { DEFAULT_PREFERENCES } from '@/services/demo-data';
import { StorageKeys, clearAll, readJSON, writeJSON } from '@/services/storage';
import { parseMarkVariant } from '@/features/aurey/style-variants';
import type { StudentProfile, StudyPreferences } from '@/types';

/**
 * Keeps the `profiles` row of the signed-in account and the profile on the phone in step.
 *
 * Rule: on sign-in the SERVER wins when the account already has a row (a new phone gets the account's
 * profile); when it has none, what is on the phone goes up. After that every local change is pushed.
 * Everything here is best-effort: offline or refused, the app keeps working on the local copy.
 *
 * It reads and writes storage directly instead of going through the other services, so a pull can
 * never trigger a push and the services can call `queueProfilePush` without an import cycle.
 */

async function readLocal(): Promise<LocalProfileState> {
  const [profile, preferences, onboardingCompleted, look] = await Promise.all([
    readJSON<StudentProfile>(StorageKeys.profile, { name: '', university: '', degree: '' }),
    readJSON<StudyPreferences>(StorageKeys.preferences, DEFAULT_PREFERENCES),
    readJSON<boolean>(StorageKeys.onboardingCompleted, false),
    readJSON<unknown>(StorageKeys.aureyMarkVariant, null),
  ]);
  return { profile, preferences, onboardingCompleted, aureyLook: parseMarkVariant(look) };
}

async function currentUserId(): Promise<string | null> {
  const { data } = (await supabase?.auth.getSession()) ?? { data: null };
  return data?.session?.user.id ?? null;
}

/** Uploads the local profile. Skipped until onboarding is done, so an empty profile never goes up. */
export async function pushProfile(): Promise<void> {
  if (!supabase) return;
  try {
    const userId = await currentUserId();
    if (!userId) return;
    const local = await readLocal();
    if (!local.onboardingCompleted) return;
    // A refused upsert returns { error } instead of throwing; surface it so the catch below handles it.
    const { error } = await supabase.from('profiles').upsert(toRow(userId, local), { onConflict: 'user_id' });
    if (error) throw error;
  } catch {
    // Offline or refused: the next change tries again.
  }
}

let timer: ReturnType<typeof setTimeout> | null = null;

/** Called after any local profile change; several edits in a row become one upload. */
export function queueProfilePush(): void {
  if (!supabase) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void pushProfile();
  }, 800);
}

/** Drops a push that is still waiting (account deletion: nothing may go up to an account about to vanish). */
export function cancelPendingProfilePush(): void {
  if (timer) clearTimeout(timer);
  timer = null;
}

/**
 * Runs once per sign-in. Returns whether the account has finished onboarding, so the caller can open
 * the app straight away on a phone that has never seen it.
 */
/** True when this phone holds another account's data (or none yet): the app must wait for the sync. */
export async function mustWaitForSync(userId: string): Promise<boolean> {
  return (await readJSON<string | null>(StorageKeys.dataOwner, null)) !== userId;
}

export async function syncProfileOnSignIn(
  userId: string,
): Promise<{ onboardingCompleted: boolean; wiped: boolean; reached: boolean }> {
  // The phone's data belongs to one account. A different login must not inherit it (nor push it into
  // the new account), so it is wiped first. Data from before accounts existed has no owner and goes to
  // whoever signs in first.
  resetDataSync(); // no upload until this sign-in step has finished
  const owner = await readJSON<string | null>(StorageKeys.dataOwner, null);
  let wiped = false;
  if (owner !== null && owner !== userId) {
    try {
      removeAvatarPhoto(
        (await readJSON<StudentProfile>(StorageKeys.profile, { name: '', university: '', degree: '' })).avatar
          ?.photo,
      );
    } catch {
      // No readable photo to remove; the wipe goes on.
    }
    await clearAll();
    await clearAICache();
    wiped = true;
  }

  const profile = await syncProfileStep(userId);
  // The semester data: pulled down on a phone with nothing, otherwise pushed up (see data-sync).
  const dataReached = await syncDataOnSignIn({ wiped, hadOwner: owner !== null });
  const reached = profile.reached && dataReached;
  // The phone only becomes this account's once the account's data really arrived (or was sent), so a
  // failed attempt is simply retried instead of leaving an empty phone marked as complete.
  if (reached) await writeJSON(StorageKeys.dataOwner, userId);
  return { onboardingCompleted: profile.onboardingCompleted, wiped, reached };
}

async function syncProfileStep(userId: string): Promise<{ onboardingCompleted: boolean; reached: boolean }> {
  const local = await readLocal();
  if (!supabase) return { onboardingCompleted: local.onboardingCompleted, reached: false };
  try {
    const { data, error } = await supabase.from('profiles').select('*').eq('user_id', userId).maybeSingle();
    if (error) return { onboardingCompleted: local.onboardingCompleted, reached: false };

    if (!data) {
      await pushProfile();
      return { onboardingCompleted: local.onboardingCompleted, reached: true };
    }

    const merged = fromRow(data as ProfileRow, local);
    await Promise.all([
      writeJSON(StorageKeys.profile, merged.profile),
      writeJSON(StorageKeys.preferences, merged.preferences),
      writeJSON(StorageKeys.aureyMarkVariant, merged.aureyLook),
      merged.onboardingCompleted ? writeJSON(StorageKeys.onboardingCompleted, true) : Promise.resolve(),
    ]);
    return { onboardingCompleted: merged.onboardingCompleted, reached: true };
  } catch {
    return { onboardingCompleted: local.onboardingCompleted, reached: false };
  }
}

/**
 * Last upload before signing out, so what was done since the last sync is not lost when the phone's
 * data is cleared for the next account. Never waits more than a few seconds (offline = it just moves on).
 */
export async function flushBeforeSignOut(): Promise<void> {
  const patience = new Promise<void>((resolve) => setTimeout(resolve, 5000));
  await Promise.race([Promise.all([pushProfile(), pushData()]).then(() => undefined), patience]);
}

/** Sign-out: nothing may be uploaded until the next sign-in has been synced. */
export { resetDataSync as resetSync };
