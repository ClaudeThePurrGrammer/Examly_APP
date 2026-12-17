/**
 * The student's OpenRouter key lives in the phone's secure store (the Keychain on iOS) and nowhere else:
 * not in AsyncStorage, not in logs. The module is loaded on demand, like in `legacy-cleanup.ts`, so the
 * tests and the web bundle do not need it.
 */
const KEY_ITEM = 'examly.openrouter.key';

type SecureStoreLike = {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
  isAvailableAsync(): Promise<boolean>;
};

function secureStore(): SecureStoreLike | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const loaded = require('expo-secure-store') as Partial<SecureStoreLike> | undefined;
    return loaded && typeof loaded.getItemAsync === 'function' ? (loaded as SecureStoreLike) : null;
  } catch {
    return null;
  }
}

export async function loadOpenRouterKey(): Promise<string | null> {
  try {
    return (await secureStore()?.getItemAsync(KEY_ITEM)) || null;
  } catch {
    return null;
  }
}

export async function saveOpenRouterKey(key: string): Promise<void> {
  const store = secureStore();
  if (!store || !(await store.isAvailableAsync().catch(() => false))) {
    throw new Error('Su questo dispositivo non c’è un portachiavi sicuro: la chiave non può essere salvata.');
  }
  await store.setItemAsync(KEY_ITEM, key);
}

export async function deleteOpenRouterKey(): Promise<void> {
  await secureStore()?.deleteItemAsync(KEY_ITEM).catch(() => undefined);
}

/** `sk-or-v1-…a1b2`: enough to recognise the key on screen, not enough to use it. */
export function maskKey(key: string): string {
  return key.length > 16 ? `${key.slice(0, 9)}…${key.slice(-4)}` : '••••';
}
