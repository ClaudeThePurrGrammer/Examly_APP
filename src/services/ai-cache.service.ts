import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * A small on-device cache for AI-generated results, keyed by the meaningful
 * inputs that produced them (e.g. "same topic, same mastery, same question
 * count" → same cached quiz). This is the "controllo costi" rule from the
 * AIService contract: identical requests reuse the last answer instead of
 * paying for the provider again, with a TTL as a safety net so the student
 * can still ask for something fresher later.
 *
 * Free-form conversation (`chat`) is deliberately never cached here — each
 * message is a genuine, one-off exchange.
 */

const PREFIX = 'examly:ai-cache:';

type CacheEntry<T> = { value: T; expiresAt: number };

export async function getCachedAIResult<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    if (!raw) return null;

    const entry = JSON.parse(raw) as CacheEntry<T>;
    if (Date.now() > entry.expiresAt) {
      await AsyncStorage.removeItem(PREFIX + key);
      return null;
    }
    return entry.value;
  } catch {
    return null;
  }
}

export async function setCachedAIResult<T>(key: string, value: T, ttlMs: number): Promise<void> {
  const entry: CacheEntry<T> = { value, expiresAt: Date.now() + ttlMs };
  await AsyncStorage.setItem(PREFIX + key, JSON.stringify(entry));
}

/** Wipes every cached AI result. Called when the student resets their data. */
export async function clearAICache(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  const aiKeys = keys.filter((key) => key.startsWith(PREFIX));
  if (aiKeys.length > 0) {
    await AsyncStorage.multiRemove(aiKeys);
  }
}

export const AI_CACHE_TTL = {
  /** A study plan is worth regenerating if the student's situation hasn't moved in this long. */
  plan: 6 * 60 * 60 * 1000,
  /** A quiz stays valid until mastery on the topic actually changes (the cache key already
   * captures that) — this TTL just guarantees a periodic refresh even if it doesn't. */
  quiz: 24 * 60 * 60 * 1000,
  material: 24 * 60 * 60 * 1000,
} as const;
