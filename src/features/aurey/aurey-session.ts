import { appendMessage, nextAureyId } from '@/features/aurey/aurey-store';
import type { AureyContext, AureyMessage, AureyThreadScope } from '@/features/aurey/aurey.types';
import { getAIService } from '@/services/AIService';

/**
 * The five study-specific quick actions inside a session (item 3) — a
 * fixed set, topic name interpolated where it reads naturally. Distinct
 * from `aurey-routing.ts`'s generic per-screen chips: this panel is a
 * dedicated study companion, not the general-purpose sheet.
 */
export function buildSessionQuickActions(topicTitle: string | null): string[] {
  const explain = topicTitle ? `Spiegami ${topicTitle}` : 'Spiegami questo argomento';
  return [
    explain,
    'Fammi 3 domande',
    'Dammi un esempio pratico',
    'Non ho capito questo passaggio',
    'Riassumi in 5 punti',
  ];
}

/** The one quick action that opens the interactive mini-quiz instead of sending a chat message. */
export const QUIZ_QUICK_ACTION = 'Fammi 3 domande';

const CLOSING_TIMEOUT_MS = 12_000;

/**
 * Aurey's one self-initiated message (item 4): a short closing note once
 * the session ends, before the self-rating — she never speaks up on her
 * own during the timer. A synthetic instruction is sent to the model but
 * deliberately NOT stored or shown as if the student wrote it; only her
 * reply is appended to the thread. Fails silently on error or timeout —
 * this is a bonus touch the student didn't ask for, so nothing here should
 * interrupt the flow to the rating screen.
 */
export async function requestAureySessionClosing(
  scope: AureyThreadScope,
  context: AureyContext | null,
  summary: { topicTitle: string; durationMinutes: number },
): Promise<AureyMessage | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CLOSING_TIMEOUT_MS);

  const instruction = `[Istruzione di sistema — non è un messaggio dello studente, non aspettarti una risposta] La sessione di studio è appena terminata: ha lavorato su "${summary.topicTitle}" per ${summary.durationMinutes} minuti. Scrivi un messaggio di chiusura breve (2-3 frasi): riconosci cosa ha fatto e suggerisci una cosa concreta per la prossima volta. Non fare domande.`;

  try {
    let assembled = '';
    const reply = await getAIService().chatStream(
      [{ role: 'user', content: instruction }],
      context ?? undefined,
      (token) => {
        assembled += token;
      },
      controller.signal,
    );
    const content = reply.content || assembled;
    if (!content) return null;

    const message: AureyMessage = {
      id: nextAureyId('msg'),
      role: 'assistant',
      content,
      createdAt: new Date().toISOString(),
      status: 'done',
    };
    await appendMessage(scope, message);
    return message;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
