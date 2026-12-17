import { clearAureyThreads } from '@/features/aurey/aurey-store';
import { cancelAllReminders } from '@/services/notifications.service';
import { resetOnboarding } from '@/services/onboarding.service';
import { StorageKeys, removeKeys } from '@/services/storage';

/**
 * Removes everything of the deleted account from this phone.
 *
 * `resetOnboarding` already wipes the semester data, the avatar file and the AI cache while keeping the
 * device-level preferences (theme, haptics, installId). It keeps `dataOwner` on purpose (a plain reset
 * stays the same account), so here it is dropped explicitly: otherwise the next login would believe
 * this phone still belongs to a user that no longer exists. Every step is best-effort and independent,
 * so one failure never leaves the rest of the data behind.
 */
export async function wipeLocalAccountData(): Promise<void> {
  // The owner goes first: if the app dies midway, nobody can inherit the leftovers as "theirs".
  await removeKeys([StorageKeys.dataOwner]).catch(() => undefined);
  await resetOnboarding().catch(() => undefined);
  await clearAureyThreads().catch(() => undefined);
  await cancelAllReminders();
}
