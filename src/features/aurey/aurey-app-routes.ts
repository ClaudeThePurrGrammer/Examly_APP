import type { Href } from 'expo-router';

/**
 * The single map of screens Aurey is allowed to send a student to — item 1
 * of this phase. Keys mirror `server/lib/aurey/app-routes.ts` (that file
 * only needs the key names + short descriptions, to build the model's tool
 * enum; the real Expo Router paths live here, the only side that actually
 * knows them). Keep the two lists of keys identical — a key on one side
 * with no match on the other is either a route Aurey can never actually
 * reach, or a route the model can never be told exists.
 *
 * Deliberately only static, data-less screens: the model doesn't know real
 * exam/topic ids, so it can only point at a *kind* of screen, never one
 * specific record.
 */
export type AureyRouteKey =
  | 'home'
  | 'calendario'
  | 'esami'
  | 'progressi'
  | 'planner'
  | 'assistant'
  | 'materiali'
  | 'impostazioni'
  | 'profilo'
  | 'aggiungi-esame'
  | 'aggiungi-corso'
  | 'aggiungi-task';

export type AureyRoute = { href: Href; label: string };

export const AUREY_APP_ROUTES: Record<AureyRouteKey, AureyRoute> = {
  home: { href: '/', label: 'Vai a Home' },
  calendario: { href: '/(tabs)/calendario', label: 'Apri Calendario' },
  esami: { href: '/(tabs)/esami', label: 'Apri Esami' },
  progressi: { href: '/(tabs)/progressi', label: 'Apri Progressi' },
  planner: { href: '/planner', label: 'Apri Planner AI' },
  assistant: { href: '/assistant', label: 'Apri Aurey a schermo intero' },
  materiali: { href: '/materials', label: 'Apri Materiale di studio' },
  impostazioni: { href: '/settings', label: 'Apri Impostazioni' },
  profilo: { href: '/profile', label: 'Apri Profilo' },
  'aggiungi-esame': { href: '/add/exam', label: 'Aggiungi esame' },
  'aggiungi-corso': { href: '/add/course', label: 'Aggiungi corso' },
  'aggiungi-task': { href: '/add/task', label: 'Aggiungi promemoria' },
};

export function isAureyRouteKey(value: unknown): value is AureyRouteKey {
  // An own key, not `in`: "constructor" and "toString" are `in` every object.
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(AUREY_APP_ROUTES, value);
}
