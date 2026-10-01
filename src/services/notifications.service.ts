import { StorageKeys, readJSON, writeJSON } from '@/services/storage';

/**
 * Whether the student wants study reminders. This is a stored preference
 * only — Examly does not yet schedule real push notifications (that needs
 * a permissions flow and a delivery mechanism of its own); the toggle is
 * honest about that in its own copy rather than pretending to deliver
 * something it doesn't.
 */

export async function getNotificationsEnabled(): Promise<boolean> {
  return readJSON<boolean>(StorageKeys.notificationsEnabled, true);
}

export async function setNotificationsEnabled(enabled: boolean): Promise<void> {
  await writeJSON(StorageKeys.notificationsEnabled, enabled);
}
