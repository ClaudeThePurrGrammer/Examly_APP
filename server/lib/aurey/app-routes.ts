/**
 * Server-side mirror of `src/features/aurey/aurey-app-routes.ts` — keys and
 * short descriptions only, for the `suggest_screen` tool's enum below (see
 * `actions.ts`). The real Expo Router paths never live here: only the
 * client resolves a key to an actual `Href`. Keep this key list identical
 * to the client's — a key on one side with no match on the other is either
 * a route Aurey can never reach, or one the model can never be told about.
 */
export const AUREY_ROUTE_KEYS = [
  'home',
  'calendario',
  'esami',
  'progressi',
  'planner',
  'assistant',
  'materiali',
  'impostazioni',
  'profilo',
  'aggiungi-esame',
  'aggiungi-corso',
  'aggiungi-task',
] as const;

export type AureyRouteKey = (typeof AUREY_ROUTE_KEYS)[number];

export const AUREY_ROUTE_DESCRIPTIONS: Record<AureyRouteKey, string> = {
  home: 'Schermata Home, il riepilogo generale',
  calendario: 'Calendario di sessioni, esami e promemoria',
  esami: 'Elenco degli esami',
  progressi: 'Progressi e padronanza per argomento',
  planner: 'Planner AI, che propone cosa studiare ora',
  assistant: 'Aurey a schermo intero',
  materiali: 'Materiale di studio',
  impostazioni: 'Impostazioni dell\'app',
  profilo: 'Profilo dello studente',
  'aggiungi-esame': 'Form per aggiungere un esame',
  'aggiungi-corso': 'Form per aggiungere un corso',
  'aggiungi-task': 'Form per aggiungere un promemoria',
};

export function isAureyRouteKey(value: string): value is AureyRouteKey {
  return (AUREY_ROUTE_KEYS as readonly string[]).includes(value);
}
