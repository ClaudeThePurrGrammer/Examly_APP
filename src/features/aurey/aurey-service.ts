import { messagesForRetry } from '@/features/aurey/aurey-retry';
import { appendMessage, getThread, nextAureyId, saveThread } from '@/features/aurey/aurey-store';
import type { AureyContext, AureyMessage, AureyThread } from '@/features/aurey/aurey.types';
import { recordAureyMessageSent } from '@/features/aurey/aurey-quota';
import { AiAuthError } from '@/services/ai-auth';
import { getAIService } from '@/services/AIService';

export type SendMessageHandle = {
  /** Resolves once Aurey's reply is complete, cancelled or failed — always persisted either way. */
  done: Promise<{ thread: AureyThread; assistantMessage: AureyMessage }>;
  /** Stops the in-flight request. The reply already streamed is kept, not discarded. */
  cancel: () => void;
};

/**
 * Sends one message to Aurey and streams the reply back through `onToken`.
 * Persists both the student's message and Aurey's reply to the thread's
 * local store (`aurey-store.ts`) — the caller only needs to render what
 * `onToken` hands it as it arrives.
 */
export function sendMessage(
  thread: AureyThread,
  text: string,
  context: AureyContext | null,
  onToken: (token: string, assembled: string) => void,
  options: { retry?: boolean } = {},
): SendMessageHandle {
  const trimmed = text.trim();
  const controller = new AbortController();

  const done = (async () => {
    const userMessage: AureyMessage = {
      id: nextAureyId('msg'),
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
      status: 'done',
    };
    let threadWithUser: AureyThread;
    if (options.retry) {
      // Regenerates the answer to the question already stored: the failed reply goes, the
      // question stays once, and the quota is not charged again for the same turn.
      const stored = await getThread(thread.scope);
      threadWithUser = await saveThread({
        ...stored,
        messages: messagesForRetry(stored.messages, userMessage),
      });
    } else {
      threadWithUser = await appendMessage(thread.scope, userMessage);
      await recordAureyMessageSent();
    }

    // Failed turns aren't real conversation — don't feed them back to the model.
    const history = threadWithUser.messages
      .filter((message) => message.status !== 'error')
      .map(({ role, content }) => ({ role, content }));

    let assembled = '';
    try {
      const reply = await getAIService().chatStream(
        history,
        context ?? undefined,
        (token) => {
          assembled += token;
          onToken(token, assembled);
        },
        controller.signal,
      );

      const assistantMessage: AureyMessage = {
        id: nextAureyId('msg'),
        role: 'assistant',
        content: reply.content || assembled,
        createdAt: new Date().toISOString(),
        status: 'done',
        action: reply.action,
        suggestedRoute: reply.suggestedRoute,
      };
      const finalThread = await appendMessage(thread.scope, assistantMessage);
      return { thread: finalThread, assistantMessage };
    } catch (error) {
      // A cancelled request isn't a failure — keep whatever streamed so far
      // and stop quietly, exactly like the student asked.
      const cancelled = controller.signal.aborted;
      // The student only sees a generic line; in development the real cause (network, 404, 502…) goes to Metro.
      if (__DEV__ && !cancelled) console.warn('[aurey] errore', error);
      const assistantMessage: AureyMessage = {
        id: nextAureyId('msg'),
        role: 'assistant',
        content: assembled || (cancelled ? '' : errorReplyFor(error)),
        createdAt: new Date().toISOString(),
        status: cancelled ? 'done' : 'error',
      };
      const finalThread = await appendMessage(thread.scope, assistantMessage);
      return { thread: finalThread, assistantMessage };
    }
  })();

  return { done, cancel: () => controller.abort() };
}

function errorReplyFor(error: unknown): string {
  if (error instanceof AiAuthError) return error.message;
  if (error instanceof Error && error.message.includes('(503)')) {
    return 'Aurey è molto richiesta in questo momento, riprova tra qualche secondo.';
  }
  return 'Aurey non è raggiungibile in questo momento. Riprova tra poco.';
}
