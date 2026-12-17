import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * What the "Provider di AI" feature (removed in November 2026) may have left on a phone: the student's
 * own API key, kept in the secure store, and the model they had picked. Deleting an item that is not
 * there does nothing, so this is safe to run on every start.
 */
const REMOVED_SECURE_ITEMS = ['examly.soul.apiKey'];
const REMOVED_STORAGE_KEYS = ['examly:soul-config'];

type SecureStoreLike = { deleteItemAsync(key: string): Promise<void> };

/** Loaded on demand, as the old feature did: a build without `expo-secure-store` still starts. */
function secureStore(): SecureStoreLike | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const module = require('expo-secure-store') as Partial<SecureStoreLike> | undefined;
    return module && typeof module.deleteItemAsync === 'function' ? (module as SecureStoreLike) : null;
  } catch {
    return null;
  }
}

export async function clearRemovedProviderData(): Promise<void> {
  const store = secureStore();
  await Promise.all([
    ...REMOVED_SECURE_ITEMS.map((key) => store?.deleteItemAsync(key).catch(() => undefined)),
    AsyncStorage.multiRemove(REMOVED_STORAGE_KEYS).catch(() => undefined),
  ]);
}
