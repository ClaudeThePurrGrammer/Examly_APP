/**
 * PKCE for the OpenRouter OAuth flow (https://openrouter.ai/docs/guides/overview/auth/oauth): a random
 * verifier, and its S256 challenge, base64url(SHA-256(verifier)). The random bytes and the hash come from
 * expo-crypto (`openrouter-connect.ts`); what is here is pure, so the tests can check it against the
 * example in RFC 7636.
 */

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Standard, padded base64 of raw bytes. */
export function bytesToBase64(bytes: Uint8Array): string {
  let out = '';
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index] ?? 0;
    const second = bytes[index + 1] ?? 0;
    const third = bytes[index + 2] ?? 0;
    const triple = (first << 16) | (second << 8) | third;
    out += BASE64_ALPHABET.charAt((triple >> 18) & 63);
    out += BASE64_ALPHABET.charAt((triple >> 12) & 63);
    out += index + 1 < bytes.length ? BASE64_ALPHABET.charAt((triple >> 6) & 63) : '=';
    out += index + 2 < bytes.length ? BASE64_ALPHABET.charAt(triple & 63) : '=';
  }
  return out;
}

/** base64 → base64url without padding (RFC 4648 §5), the form PKCE uses. */
export function base64ToBase64Url(base64: string): string {
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** The verifier for 32 random bytes: 43 characters of [A-Za-z0-9-_], inside RFC 7636's 43–128. */
export function verifierFromBytes(bytes: Uint8Array): string {
  if (bytes.length < 32) throw new Error('PKCE: servono almeno 32 byte casuali');
  return base64ToBase64Url(bytesToBase64(bytes));
}
