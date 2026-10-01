import { streamText } from '@/utils/text-stream';

/**
 * What Aurey says when `getAIBackendBaseUrl()` is `null` — the backend
 * simply hasn't been deployed/configured yet (see server/README.md), not a
 * network failure. This is the only place in the app allowed to show a
 * fabricated reply, and it always says so up front: Aurey never pretends a
 * demo answer is a real one.
 */
const DEMO_REPLY =
  'Modalità demo: backend non collegato. Non posso ancora risponderti davvero — questo è un testo di prova. Per parlare con la vera Aurey, configura server/README.md e imposta expo.extra.aiApiBaseUrl. Nel frattempo il resto di Examly funziona già sui tuoi dati reali: Planner AI, Quiz e Materiale di studio.';

/** Streams the fixed demo reply above, word by word, respecting cancellation. */
export async function streamAureyMockReply(
  onToken: (token: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  return streamText(DEMO_REPLY, onToken, signal, 20);
}
