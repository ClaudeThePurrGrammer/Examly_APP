import type { AureyMarkVariant } from '@/types';

/**
 * The store's logic with no React or storage import, so the ordering rules
 * can be tested in plain jest.
 *
 * `read` starts immediately: whoever mounts the mark later finds the stored
 * look already there instead of flashing the default. A choice committed
 * before the read answers wins — a late read must never undo it. A failed
 * read leaves the default in place.
 */
export function createMarkVariantStore(options: {
  initial: AureyMarkVariant;
  read: () => Promise<AureyMarkVariant>;
  write: (variant: AureyMarkVariant) => Promise<void>;
}) {
  let current = options.initial;
  let committed = false;
  const listeners = new Set<() => void>();

  const set = (next: AureyMarkVariant) => {
    if (next === current) return;
    current = next;
    listeners.forEach((listener) => listener());
  };

  options.read().then(
    (stored) => {
      if (!committed) set(stored);
    },
    () => undefined,
  );

  return {
    get: () => current,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    async commit(variant: AureyMarkVariant) {
      committed = true;
      set(variant);
      await options.write(variant);
    },
  };
}
