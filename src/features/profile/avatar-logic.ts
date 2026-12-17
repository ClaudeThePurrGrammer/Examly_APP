import type { IconName } from '@/components/ui/icon';
import { AvatarPalette } from '@/constants/theme';
import type { AvatarChoice } from '@/types';

/** Pure logic of the profile picture: no React, so it can be tested. */

/** The symbols offered next to "initials". Only icons that already exist in the set. */
export const AVATAR_SYMBOLS: readonly IconName[] = [
  'book',
  'sparkle',
  'topic',
  'exam',
  'plan',
  'progress',
  'clock',
];

const DEFAULT_SYMBOL_LABELS: Partial<Record<IconName, string>> = {
  book: 'Libro',
  sparkle: 'Scintilla',
  topic: 'Argomento',
  exam: 'Esame',
  plan: 'Piano',
  progress: 'Progressi',
  clock: 'Orologio',
};

export function avatarSymbolLabel(symbol: IconName): string {
  return DEFAULT_SYMBOL_LABELS[symbol] ?? symbol;
}

/** The palette entry for an id, or null when the stored id is unknown (an old or edited value). */
export function findAvatarColor(id: string | undefined) {
  return AvatarPalette.find((entry) => entry.id === id) ?? null;
}

/**
 * Brings whatever is stored into something drawable: an unknown colour falls
 * back to "no choice" (the glass tile), an unknown symbol to the initials.
 * A photo survives on its own: without a valid colour it keeps the first one,
 * so removing the photo later lands on a tile that exists.
 */
export function normalizeAvatar(choice: AvatarChoice | undefined): AvatarChoice | undefined {
  if (!choice) return undefined;
  const photo = typeof choice.photo === 'string' && choice.photo.length > 0 ? choice.photo : undefined;
  const color = findAvatarColor(choice.color) ?? (photo ? AvatarPalette[0] : null);
  if (!color) return undefined;
  const symbol = AVATAR_SYMBOLS.includes(choice.symbol as IconName) ? choice.symbol : null;
  return photo ? { color: color.id, symbol, photo } : { color: color.id, symbol };
}
