import { StorageKeys, readJSON, writeJSON } from '@/services/storage';

/**
 * Whether opening the Aurey panel during a study session should pause the
 * timer. Default is `false`: the timer keeps running while chatting with
 * Aurey, since most questions are quick and the whole point of the session
 * is the time spent, not the chat.
 */
export async function getPauseTimerForAurey(): Promise<boolean> {
  return readJSON<boolean>(StorageKeys.pauseTimerForAurey, false);
}

export async function setPauseTimerForAurey(enabled: boolean): Promise<void> {
  await writeJSON(StorageKeys.pauseTimerForAurey, enabled);
}
