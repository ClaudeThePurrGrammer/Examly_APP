import type { VercelRequest, VercelResponse } from '@vercel/node';

/**
 * The Expo Go app runs on-device, not in a browser, so CORS is irrelevant
 * to it — but keeping permissive CORS here means the same endpoints are
 * also usable from a web build, a local `vercel dev` test page, or curl,
 * without a second configuration. Every route is POST-only.
 */
export function withCORS(
  handler: (req: VercelRequest, res: VercelResponse) => Promise<void> | void,
) {
  return async (req: VercelRequest, res: VercelResponse) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    // Authorization carries the Supabase token and X-OpenRouter-Key the student's own OpenRouter key;
    // without them a browser (web build) fails the preflight.
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-OpenRouter-Key');

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Metodo non consentito: usa POST.' });
      return;
    }

    await handler(req, res);
  };
}
