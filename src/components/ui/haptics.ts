import * as ExpoHaptics from 'expo-haptics';
import { Platform } from 'react-native';

import { StorageKeys, readJSON, writeJSON } from '@/services/storage';

export type HapticKind = 'selection' | 'success' | 'warning' | 'error' | 'impactLight';

/**
 * Whether haptic feedback is on. Defaults to enabled; a future "Feedback
 * aptico" toggle in Impostazioni reads and writes this same key — no
 * screen does yet, so today this always resolves to the default.
 */
export async function getHapticsEnabled(): Promise<boolean> {
  return readJSON<boolean>(StorageKeys.hapticsEnabled, true);
}

export async function setHapticsEnabled(enabled: boolean): Promise<void> {
  await writeJSON(StorageKeys.hapticsEnabled, enabled);
}

async function canFire(): Promise<boolean> {
  // expo-haptics has no web implementation — asking it to fire there throws.
  return Platform.OS !== 'web' && (await getHapticsEnabled());
}

/** A single option chosen from a set (a rating, a quiz answer, a chip). */
export async function selection(): Promise<void> {
  if (!(await canFire())) return;
  await ExpoHaptics.selectionAsync();
}

/** A state change that succeeded (sessione completata, piano applicato). */
export async function success(): Promise<void> {
  if (!(await canFire())) return;
  await ExpoHaptics.notificationAsync(ExpoHaptics.NotificationFeedbackType.Success);
}

/** A state change worth a soft heads-up, not an error (es. risposta quiz sbagliata). */
export async function warning(): Promise<void> {
  if (!(await canFire())) return;
  await ExpoHaptics.notificationAsync(ExpoHaptics.NotificationFeedbackType.Warning);
}

/** A blocking validation failure. */
export async function error(): Promise<void> {
  if (!(await canFire())) return;
  await ExpoHaptics.notificationAsync(ExpoHaptics.NotificationFeedbackType.Error);
}

/** A light, generic confirmation (es. eliminazione confermata). */
export async function impactLight(): Promise<void> {
  if (!(await canFire())) return;
  await ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Light);
}

const byKind: Record<HapticKind, () => Promise<void>> = {
  selection,
  success,
  warning,
  error,
  impactLight,
};

/** Fires the haptic named by `kind` — the generic entry point `PressableScale` uses. */
export async function triggerHaptic(kind: HapticKind): Promise<void> {
  await byKind[kind]();
}

/**
 * What just happened, in the app's own vocabulary. Screens say *this*, never
 * which vibration to play — the mapping below is the single place that
 * decides, so "rimandare" feels the same whether it happened via a swipe, a
 * context menu, or the calendar.
 */
export type HapticEvent =
  /** A choice among options: a chip, a quiz answer, a rating. */
  | 'selection'
  /** Something was toggled or saved and now reads differently. */
  | 'stateChanged'
  /** A session, quiz or activity finished. */
  | 'completed'
  /** Something was moved to later — softer than a failure, still noticed. */
  | 'postponed'
  /** A deletion the student confirmed. */
  | 'removed'
  /** A blocking validation error. */
  | 'blocked'
  /** A panel or contextual menu opened under the finger. */
  | 'menuOpened';

const byEvent: Record<HapticEvent, HapticKind> = {
  selection: 'selection',
  stateChanged: 'selection',
  completed: 'success',
  postponed: 'warning',
  removed: 'impactLight',
  blocked: 'error',
  menuOpened: 'selection',
};

/** The entry point screens should use. See `HapticEvent` for why. */
export async function hapticFor(event: HapticEvent): Promise<void> {
  await triggerHaptic(byEvent[event]);
}
