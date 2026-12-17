import { messagesForRetry } from '@/features/aurey/aurey-retry';
import type { AureyMessage } from '@/features/aurey/aurey.types';

const make = (
  id: string,
  role: AureyMessage['role'],
  status: AureyMessage['status'] = 'done',
): AureyMessage => ({
  id,
  role,
  content: id,
  createdAt: '2026-10-12T10:00:00.000Z',
  status,
});

describe('messagesForRetry', () => {
  it('drops the failed reply and keeps the user message once', () => {
    const messages = [make('u1', 'user'), make('a1', 'assistant', 'error')];
    const result = messagesForRetry(messages, make('new', 'user'));
    expect(result.map((message) => message.id)).toEqual(['u1']);
  });

  it('keeps earlier turns and drops only the trailing failures', () => {
    const messages = [
      make('u0', 'user'),
      make('a0', 'assistant'),
      make('u1', 'user'),
      make('a1', 'assistant', 'error'),
    ];
    const result = messagesForRetry(messages, make('new', 'user'));
    expect(result.map((message) => message.id)).toEqual(['u0', 'a0', 'u1']);
  });

  it('appends the user message when the thread does not end on one', () => {
    const result = messagesForRetry([make('a1', 'assistant', 'error')], make('new', 'user'));
    expect(result.map((message) => message.id)).toEqual(['new']);
  });
});
