/** Pure checks of the login form: no React, so they can be tested. */

/** Deliberately loose: one "@", something on both sides, a dot in the domain. The server has the last word. */
export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

/** Supabase's own default minimum is 6; the app asks for 8. */
export const MIN_PASSWORD_LENGTH = 8;

export function isValidPassword(value: string): boolean {
  return value.length >= MIN_PASSWORD_LENGTH;
}

/** What is wrong with a new password and its confirmation, or `null` when it can be saved. */
export function newPasswordIssue(password: string, confirm: string): string | null {
  if (!isValidPassword(password)) return `Almeno ${MIN_PASSWORD_LENGTH} caratteri.`;
  if (password !== confirm) return 'Le due password non coincidono.';
  return null;
}

/** A message under the form, with an optional way out to the other page. */
export type AuthNotice = {
  text: string;
  action?: { label: string; to: 'login' | 'signup' };
};

const PROVIDER_NAMES: Record<string, string> = {
  google: 'Google',
  apple: 'Apple',
};

/** "Google", "Google e Apple" — only the social methods, never 'email'. */
function socialNames(providers: string[]): string {
  const names = providers.map((p) => PROVIDER_NAMES[p]).filter((name): name is string => Boolean(name));
  return names.join(' e ');
}

/**
 * What to tell the student when the password login was refused. `providers` is what the server says
 * the e-mail can sign in with (`[]` = no such account, `null` = unknown); `fallback` is the generic text.
 */
export function loginFailureNotice(providers: string[] | null, fallback: string): AuthNotice {
  if (providers === null) return { text: fallback };
  if (providers.length === 0) {
    return {
      text: 'Non esiste un account con questa email.',
      action: { label: 'Crea un account', to: 'signup' },
    };
  }
  if (!providers.includes('email')) {
    const names = socialNames(providers);
    return {
      text: names
        ? `Questo account usa l’accesso con ${names}. Usa il pulsante qui sopra.`
        : 'Questo account non ha una password. Usa il pulsante qui sopra.',
    };
  }
  return { text: 'La password non è corretta.' };
}

/** What to tell the student who is signing up with an e-mail that already has an account. */
export function existingAccountNotice(providers: string[] | null): AuthNotice {
  const names = providers && !providers.includes('email') ? socialNames(providers) : '';
  return {
    text: names
      ? `Esiste già un account con questa email, creato con ${names}. Accedi con quel pulsante.`
      : 'Esiste già un account con questa email.',
    action: { label: 'Accedi', to: 'login' },
  };
}
