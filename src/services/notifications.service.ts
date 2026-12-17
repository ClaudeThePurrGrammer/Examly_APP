import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { buildReminderPlan } from '@/services/reminders-plan';
import { getExams, getDeadlines } from '@/services/semester.service';
import { getSessions } from '@/services/sessions.service';
import { StorageKeys, readJSON, writeJSON } from '@/services/storage';

/**
 * Study reminders as local notifications. Opt-in: nothing is scheduled, and the OS permission is never
 * asked, until the student turns reminders on (`enableReminders` is the only place that prompts).
 */

const CHANNEL_ID = 'reminders';

let handlerSet = false;
/** Shows reminders as a banner/list entry even while the app is open. Set once, at first use. */
function ensureHandler(): void {
  if (handlerSet) return;
  handlerSet = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}
ensureHandler();

export async function getNotificationsEnabled(): Promise<boolean> {
  return readJSON<boolean>(StorageKeys.notificationsEnabled, false);
}

export async function setNotificationsEnabled(enabled: boolean): Promise<void> {
  await writeJSON(StorageKeys.notificationsEnabled, enabled);
}

export type RemindersState = 'on' | 'off' | 'blocked';

/** iOS "provisional" counts as granted: its notifications are delivered, quietly. */
function isGranted(status: Notifications.NotificationPermissionsStatus): boolean {
  return status.granted || status.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
}

async function readPermission(): Promise<Notifications.NotificationPermissionsStatus | null> {
  try {
    return await Notifications.getPermissionsAsync();
  } catch {
    return null;
  }
}

export async function getRemindersState(): Promise<RemindersState> {
  if (!(await getNotificationsEnabled())) return 'off';
  const permission = await readPermission();
  return permission && isGranted(permission) ? 'on' : 'blocked';
}

export async function enableReminders(): Promise<'enabled' | 'denied' | 'blocked'> {
  try {
    let permission = await Notifications.getPermissionsAsync();
    if (!isGranted(permission)) {
      if (!permission.canAskAgain) {
        await setNotificationsEnabled(false);
        return 'blocked';
      }
      permission = await Notifications.requestPermissionsAsync();
    }
    if (!isGranted(permission)) {
      await setNotificationsEnabled(false);
      return permission.canAskAgain ? 'denied' : 'blocked';
    }
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Promemoria',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    await setNotificationsEnabled(true);
    await syncReminders();
    return 'enabled';
  } catch {
    await setNotificationsEnabled(false).catch(() => undefined);
    return 'denied';
  }
}

export async function disableReminders(): Promise<void> {
  await setNotificationsEnabled(false);
  await cancelAllReminders();
}

/** For logout / account deletion: clears what is scheduled, leaves the stored preference alone. */
export async function cancelAllReminders(): Promise<void> {
  // Queued behind any running sync so a late schedule cannot resurrect reminders after the cancel.
  const run = chain.then(() => Notifications.cancelAllScheduledNotificationsAsync());
  chain = run.catch(() => undefined);
  await run.catch(() => undefined);
}

/**
 * Development aid: one reminder in `seconds` seconds, to check the permission, channel and banner on a
 * real phone without waiting for 09:00. Never prompts. It goes through the same queue as the sync because
 * a sync's cancel-all would otherwise erase it. Returns false when reminders are not on.
 */
export async function scheduleTestReminder(seconds = 10): Promise<boolean> {
  if ((await getRemindersState()) !== 'on') return false;
  const run = chain.then(() =>
    Notifications.scheduleNotificationAsync({
      identifier: 'dev-test',
      content: { title: 'Prova promemoria', body: 'Le notifiche di Examly funzionano.' },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds,
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
      },
    }),
  );
  chain = run.catch(() => undefined);
  return run.then(
    () => true,
    () => false,
  );
}

// Serialises syncs and cancels: two overlapping cancel+schedule runs would interleave and duplicate.
let chain: Promise<unknown> = Promise.resolve();

async function runSync(): Promise<void> {
  if ((await getRemindersState()) !== 'on') return;
  const [sessions, exams, deadlines] = await Promise.all([getSessions(), getExams(), getDeadlines()]);
  const plan = buildReminderPlan({ sessions, exams, deadlines, now: new Date() });
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const reminder of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: reminder.id,
      content: { title: reminder.title, body: reminder.body },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminder.fireAt,
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
      },
    });
  }
}

/** Best effort and never prompts: rebuilds the schedule from the stored data if reminders are on. */
export function syncReminders(): Promise<void> {
  const run = chain.then(runSync);
  chain = run.catch(() => undefined);
  return run.catch(() => undefined);
}
