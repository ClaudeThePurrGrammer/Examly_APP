/**
 * Reveals a string word by word through `onToken`, so a whole-response API
 * (Examly's `/api/ai/chat` today returns one JSON blob, not a token stream)
 * can still drive a real streaming UI. The text is always genuine — this
 * only paces how it appears; it never fabricates content.
 */
export async function streamText(
  text: string,
  onToken: (token: string) => void,
  signal?: AbortSignal,
  delayMs = 24,
): Promise<string> {
  const words = text.split(' ');
  let assembled = '';

  for (let index = 0; index < words.length; index++) {
    if (signal?.aborted) break;

    const token = index === 0 ? words[index] : ` ${words[index]}`;
    assembled += token;
    onToken(token);

    if (index < words.length - 1) {
      await sleep(delayMs, signal);
    }
  }

  return assembled;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timeout = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timeout);
      resolve();
    });
  });
}
