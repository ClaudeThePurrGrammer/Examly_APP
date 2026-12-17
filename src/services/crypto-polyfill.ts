import * as Crypto from 'expo-crypto';

/**
 * Gives React Native the two Web Crypto pieces Supabase's PKCE login looks for.
 *
 * Without `crypto.subtle` the library logs "WebCrypto API is not supported" and falls back to the
 * `plain` code-challenge method, which sends the secret verifier itself in the login URL — the very
 * thing PKCE exists to avoid. Without `crypto.getRandomValues` it builds the verifier from
 * `Math.random`, which is not a secure source. Both are backed here by the native expo-crypto.
 */
export function installCryptoPolyfill(): void {
  const scope = globalThis as unknown as { crypto?: Record<string, unknown> };
  const target: Record<string, unknown> = scope.crypto ?? {};

  if (typeof target.getRandomValues !== 'function') {
    target.getRandomValues = <T extends ArrayBufferView>(array: T): T =>
      Crypto.getRandomValues(array as never) as T;
  }

  if (!target.subtle) {
    target.subtle = {
      digest: (algorithm: string | { name: string }, data: ArrayBufferView | ArrayBuffer) => {
        const name = typeof algorithm === 'string' ? algorithm : algorithm.name;
        if (name !== 'SHA-256') return Promise.reject(new Error(`Unsupported digest: ${name}`));
        return Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, data as never);
      },
    };
  }

  if (!scope.crypto) {
    Object.defineProperty(globalThis, 'crypto', { value: target, configurable: true, writable: true });
  }
}
