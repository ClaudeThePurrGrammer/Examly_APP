import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';

import { buildAuthUrl } from '@/features/openrouter/openrouter-auth';
import { base64ToBase64Url, verifierFromBytes } from '@/features/openrouter/pkce';

export type PkcePair = { verifier: string; challenge: string };

/** A fresh verifier (32 random bytes) and its S256 challenge, for one attempt at linking the account. */
export async function createPkcePair(): Promise<PkcePair> {
  const verifier = verifierFromBytes(Crypto.getRandomBytes(32));
  const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
    encoding: Crypto.CryptoEncoding.BASE64,
  });
  return { verifier, challenge: base64ToBase64Url(digest) };
}

/**
 * The documented flow without a return address (https://openrouter.ai/docs/oauth): OpenRouter opens in an
 * in-app browser and, after the student authorises Examly, shows a code that the student pastes back.
 */
export async function openForPastedCode(pair: PkcePair): Promise<void> {
  await WebBrowser.openBrowserAsync(buildAuthUrl({ challenge: pair.challenge, callbackUrl: null }));
}
