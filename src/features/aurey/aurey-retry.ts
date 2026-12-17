import type { AureyMessage } from '@/features/aurey/aurey.types';

/**
 * The messages a retry starts from: the thread without the failed reply, ending on the student's
 * own message. A retry has to regenerate the answer to a question that is already in the thread;
 * re-sending the text instead stacked a second identical user bubble on top of the first.
 *
 * `userMessage` is only appended when the thread does not already end on a user turn (a stale or
 * hand-edited store), so the model never sees the question missing.
 */
export function messagesForRetry(messages: AureyMessage[], userMessage: AureyMessage): AureyMessage[] {
  let end = messages.length;
  while (end > 0 && messages[end - 1].role === 'assistant' && messages[end - 1].status === 'error') {
    end -= 1;
  }
  const kept = messages.slice(0, end);
  const last = kept[kept.length - 1];
  return last && last.role === 'user' ? kept : [...kept, userMessage];
}
