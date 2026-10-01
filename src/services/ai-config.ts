import Constants from 'expo-constants';

/**
 * The AI backend's base URL — a plain address, not a secret. It is safe to
 * ship in the client bundle exactly the way any other API endpoint is
 * (e.g. "https://examly-ai.vercel.app"). What must NEVER appear here, in
 * app.json, or anywhere under `src/`, is the AI provider's own API key —
 * that lives only in the backend's server-side environment variables.
 *
 * Configure it in `app.json` under `expo.extra.aiApiBaseUrl`, or override
 * per-machine with the `EXPO_PUBLIC_AI_API_BASE_URL` env var when running
 * `npx expo start` (handy for pointing at `http://localhost:3000` while
 * developing the backend locally with `vercel dev`).
 */
export function getAIBackendBaseUrl(): string | null {
  const fromEnv = process.env.EXPO_PUBLIC_AI_API_BASE_URL;
  if (typeof fromEnv === 'string' && fromEnv.trim().length > 0) {
    return fromEnv.trim().replace(/\/$/, '');
  }

  const fromConfig = Constants.expoConfig?.extra?.aiApiBaseUrl;
  if (typeof fromConfig === 'string' && fromConfig.trim().length > 0) {
    return fromConfig.trim().replace(/\/$/, '');
  }

  return null;
}
