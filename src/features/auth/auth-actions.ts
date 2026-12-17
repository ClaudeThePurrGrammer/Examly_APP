import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { DELETE_ACCOUNT } from '@/constants/copy';
import { setRecovering } from '@/features/auth/auth-store';
import { markOnboardingPending } from '@/features/onboarding/status-store';
import { wipeLocalAccountData } from '@/services/account-deletion';
import { pauseDataSync } from '@/services/data-sync.service';
import { cancelAllReminders } from '@/services/notifications.service';
import {
  cancelPendingProfilePush,
  flushBeforeSignOut,
  queueProfilePush,
} from '@/services/profile-sync.service';
import { supabase } from '@/services/supabase';

/**
 * Every call here resolves to a result and never throws, so a screen has one
 * place to look. Messages are in Italian and never echo the server's raw text.
 */

export type AuthResult =
  | { ok: true }
  | { ok: true; needsConfirmation: true }
  | {
      ok: false;
      message: string;
      code?: 'email-not-confirmed' | 'cancelled' | 'already-exists' | 'invalid-link';
    };

const NOT_CONFIGURED: AuthResult = {
  ok: false,
  message: 'L’accesso non è ancora configurato su questa versione dell’app.',
};

/** Where the confirmation link and the OAuth round trip land: `examly://auth/callback`. */
export function authRedirectUrl(): string {
  return Linking.createURL('auth/callback');
}

/** Where the password-reset link lands: `examly://auth/reset`. */
export function authResetUrl(): string {
  return Linking.createURL('auth/reset');
}

function describe(error: { code?: string; message?: string; status?: number }): string {
  switch (error.code) {
    case 'invalid_credentials':
      return 'Email o password non corrette.';
    case 'email_not_confirmed':
      return 'Devi prima confermare l’email. Controlla la posta.';
    case 'user_already_exists':
    case 'email_exists':
      return 'Esiste già un account con questa email. Prova ad accedere.';
    case 'same_password':
      return 'Scegli una password diversa da quella di prima.';
    case 'weak_password':
      return 'La password è troppo debole. Usa almeno 8 caratteri.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Troppi tentativi ravvicinati. Aspetta un minuto e riprova.';
    default:
      return error.status === 0 || /network|fetch/i.test(error.message ?? '')
        ? 'Non riesco a collegarmi. Controlla la connessione.'
        : 'Qualcosa non ha funzionato. Riprova.';
  }
}

export async function signInWithEmail(email: string, password: string): Promise<AuthResult> {
  if (!supabase) return NOT_CONFIGURED;
  try {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (!error) return { ok: true };
    return {
      ok: false,
      message: describe(error),
      code: error.code === 'email_not_confirmed' ? 'email-not-confirmed' : undefined,
    };
  } catch {
    return { ok: false, message: describe({ status: 0 }) };
  }
}

export async function signUpWithEmail(email: string, password: string): Promise<AuthResult> {
  if (!supabase) return NOT_CONFIGURED;
  try {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: authRedirectUrl() },
    });
    if (error) {
      return {
        ok: false,
        message: describe(error),
        code:
          error.code === 'user_already_exists' || error.code === 'email_exists'
            ? 'already-exists'
            : undefined,
      };
    }
    // With "Confirm email" on, Supabase hides an existing address: it answers "ok" with a user that has
    // no identities. That is the sign that the account is already there.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return {
        ok: false,
        message: describe({ code: 'user_already_exists' }),
        code: 'already-exists',
      };
    }
    // With "Confirm email" on, Supabase returns the user but no session until the link is opened.
    return data.session ? { ok: true } : { ok: true, needsConfirmation: true };
  } catch {
    return { ok: false, message: describe({ status: 0 }) };
  }
}

/**
 * Which sign-in methods the e-mail has: `[]` = no account, otherwise some of 'email', 'google', 'apple'.
 * `null` = could not find out (offline, or the `account_providers` function is not installed): callers
 * then fall back to the generic messages instead of guessing.
 */
export async function lookupAccount(email: string): Promise<string[] | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.rpc('account_providers', {
      p_email: email.trim(),
    });
    if (error || !Array.isArray(data)) return null;
    return data.filter((item): item is string => typeof item === 'string');
  } catch {
    return null;
  }
}

export async function resendConfirmation(email: string): Promise<AuthResult> {
  if (!supabase) return NOT_CONFIGURED;
  try {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: authRedirectUrl() },
    });
    return error ? { ok: false, message: describe(error) } : { ok: true };
  } catch {
    return { ok: false, message: describe({ status: 0 }) };
  }
}

export async function sendPasswordReset(email: string): Promise<AuthResult> {
  if (!supabase) return NOT_CONFIGURED;
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: authResetUrl(),
    });
    return error ? { ok: false, message: describe(error) } : { ok: true };
  } catch {
    return { ok: false, message: describe({ status: 0 }) };
  }
}

/**
 * The reset link was opened: trade its code for a (recovery) session. The recovery flag goes up first,
 * so the root layout does not treat that session as a sign-in and carry the student into the app
 * before the new password is set.
 */
export async function startPasswordRecovery(code: string | undefined): Promise<AuthResult> {
  if (!supabase) return NOT_CONFIGURED;
  const invalid = {
    ok: false,
    message: 'Il link non è valido o è scaduto. Richiedine uno nuovo.',
    code: 'invalid-link',
  } as const;
  if (!code) return invalid;
  setRecovering(true);
  try {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      setRecovering(false);
      return invalid;
    }
    return { ok: true };
  } catch {
    setRecovering(false);
    return { ok: false, message: describe({ status: 0 }) };
  }
}

/** Saves the new password; on success the student is signed in and the app opens. */
export async function finishPasswordRecovery(password: string): Promise<AuthResult> {
  if (!supabase) return NOT_CONFIGURED;
  try {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return { ok: false, message: describe(error) };
    setRecovering(false);
    return { ok: true };
  } catch {
    return { ok: false, message: describe({ status: 0 }) };
  }
}

/** Gives up on the reset: the recovery session is dropped without pushing anything to the account. */
export async function cancelPasswordRecovery(): Promise<void> {
  try {
    await supabase?.auth.signOut({ scope: 'local' });
  } finally {
    setRecovering(false);
  }
}

/** Turns the `?code=` of a callback URL into a session. Used by the browser round trip and by the deep-link screen. */
export async function completeFromUrl(url: string): Promise<AuthResult> {
  if (!supabase) return NOT_CONFIGURED;
  try {
    const code = Linking.parse(url).queryParams?.code;
    if (typeof code !== 'string' || code.length === 0) {
      return {
        ok: false,
        message: 'Il link non è valido o è scaduto. Richiedine uno nuovo.',
        code: 'invalid-link',
      };
    }
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    return error
      ? {
          ok: false,
          message: 'Il link non è valido o è scaduto. Richiedine uno nuovo.',
          code: 'invalid-link',
        }
      : { ok: true };
  } catch {
    return { ok: false, message: describe({ status: 0 }) };
  }
}

export async function signInWithProvider(provider: 'google' | 'apple'): Promise<AuthResult> {
  if (!supabase) return NOT_CONFIGURED;
  try {
    const redirectTo = authRedirectUrl();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo,
        skipBrowserRedirect: true,
        // Google otherwise reuses whichever account the browser is already signed in with and never
        // shows the picker, so a second address silently lands in the first account.
        queryParams: provider === 'google' ? { prompt: 'select_account' } : undefined,
      },
    });
    if (error || !data.url) return { ok: false, message: describe(error ?? {}) };

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== 'success') {
      // Dev aid: when the browser closes without coming back (the "localhost" page), say which redirect
      // was asked for, so it can be compared with Supabase → URL Configuration → Redirect URLs.
      if (__DEV__) {
        return {
          ok: false,
          message: `[dev] Il browser non è tornato nell'app (${result.type}). Redirect richiesto: ${redirectTo}`,
        };
      }
      return { ok: false, message: '', code: 'cancelled' };
    }
    return completeFromUrl(result.url);
  } catch {
    return { ok: false, message: describe({ status: 0 }) };
  }
}

export async function signOut(): Promise<void> {
  await flushBeforeSignOut(); // keep the last changes on the account before leaving it
  try {
    await supabase?.auth.signOut();
  } catch {
    // The local session is cleared by signOut even if the server call fails.
  }
  // Reminders are the signed-in student's; the next account must not inherit them. Never throws.
  await cancelAllReminders();
}

export const DELETE_ACCOUNT_FAILED: AuthResult = {
  ok: false,
  message: DELETE_ACCOUNT.error,
};

/**
 * Deletes the account on the server (the `delete_my_account` function removes the rows and the login in
 * one transaction), then empties this phone and leaves. The service-role key never lives in the app.
 */
export async function deleteAccount(): Promise<AuthResult> {
  if (!supabase) return DELETE_ACCOUNT_FAILED;
  // Nothing may go up to an account that is about to vanish (and no flushBeforeSignOut either).
  const resumeSync = pauseDataSync();
  cancelPendingProfilePush();
  try {
    const { error } = await supabase.rpc('delete_my_account');
    if (error) throw error;
  } catch (error) {
    // Dev aid: the student only ever sees the generic message, which hides the real cause (most often
    // the 0004 migration not applied yet: PGRST202 "Could not find the function").
    if (__DEV__) console.warn('[deleteAccount] rpc failed', error);
    // One transaction: a failure means nothing was deleted, so the student keeps working as before.
    resumeSync();
    queueProfilePush();
    return DELETE_ACCOUNT_FAILED;
  }

  try {
    await wipeLocalAccountData();
  } catch {
    // The account is already gone; leaving anyway matters more than a perfect wipe.
  }
  // Without this a NEW account would find the in-memory status "completed" over an emptied phone and
  // open an empty app. Pending sends the student to the onboarding welcome, whose first button leads to
  // the sign-in (the only entry point reachable while onboarding is pending and signed out).
  markOnboardingPending();
  try {
    // 'local': the user no longer exists on the server, a global sign-out would be refused.
    // Tokens already issued stay valid until they expire; dropping the session here is the mitigation.
    await supabase.auth.signOut({ scope: 'local' });
  } catch {
    // The local session is cleared even if this reports an error.
  }
  return { ok: true };
}
