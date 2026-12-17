import { AppState } from 'react-native';

import { syncReminders } from '@/services/notifications.service';
import { StorageKeys, addWriteListener, type StorageKey } from '@/services/storage';

// Only what the plan reads: sessions, exams, deadlines, plus the on/off preference.
const WATCHED: StorageKey[] = [
  StorageKeys.exams,
  StorageKeys.sessions,
  StorageKeys.deadlines,
  StorageKeys.notificationsEnabled,
];

let stop: (() => void) | null = null;

/**
 * Reschedules reminders when the data changes (debounced) and when the app returns to the foreground
 * (the permission may have been flipped in the OS settings). Idempotent; returns the unsubscribe.
 */
export function startReminderSync(): () => void {
  if (stop) return stop;

  let timer: ReturnType<typeof setTimeout> | null = null;
  const unlisten = addWriteListener((key) => {
    if (!WATCHED.includes(key)) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      void syncReminders();
    }, 1500);
  });
  const appState = AppState.addEventListener('change', (state) => {
    if (state === 'active') void syncReminders();
  });
  void syncReminders();

  stop = () => {
    if (timer) clearTimeout(timer);
    unlisten();
    appState.remove();
    stop = null;
  };
  return stop;
}
