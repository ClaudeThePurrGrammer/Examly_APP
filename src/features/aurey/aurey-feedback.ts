import { StorageKeys, readJSON, writeJSON } from '@/services/storage';

/**
 * "Utile" / "non utile" on a long-pressed Aurey message — saved locally
 * only for now (no server round trip yet; a later phase may send this
 * back to improve the persona/rules).
 */
export type AureyFeedback = 'useful' | 'not-useful';

type FeedbackByMessageId = Record<string, AureyFeedback>;

async function readFeedback(): Promise<FeedbackByMessageId> {
  return readJSON<FeedbackByMessageId>(StorageKeys.aureyMessageFeedback, {});
}

export async function getMessageFeedback(messageId: string): Promise<AureyFeedback | null> {
  const map = await readFeedback();
  return map[messageId] ?? null;
}

export async function setMessageFeedback(messageId: string, feedback: AureyFeedback): Promise<void> {
  const map = await readFeedback();
  map[messageId] = feedback;
  await writeJSON(StorageKeys.aureyMessageFeedback, map);
}
