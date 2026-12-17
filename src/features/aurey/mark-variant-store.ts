import { useSyncExternalStore } from 'react';

import { createMarkVariantStore } from '@/features/aurey/mark-variant-core';
import { DEFAULT_MARK_VARIANT } from '@/features/aurey/style-variants';
import { getAureyMarkVariant, saveAureyMarkVariant } from '@/services/preferences.service';
import type { AureyMarkVariant } from '@/types';

/**
 * The chosen look of Aurey's mark as a tiny shared store. The mark is drawn in
 * a dozen places and the orb stays mounted under the Personalizza screen, so
 * each one reading storage on its own would show the old look until remount.
 * The read starts when this module loads, not from an effect.
 */
const store = createMarkVariantStore({
  initial: DEFAULT_MARK_VARIANT,
  read: getAureyMarkVariant,
  write: saveAureyMarkVariant,
});

/** The look to draw the mark with; the default until storage has answered. */
export function useAureyMarkVariant(): AureyMarkVariant {
  return useSyncExternalStore(store.subscribe, store.get, () => DEFAULT_MARK_VARIANT);
}

/** Saves the choice and updates every mounted mark at once. */
export const commitAureyMarkVariant = store.commit;
