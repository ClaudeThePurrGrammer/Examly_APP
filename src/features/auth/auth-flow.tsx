import { useState } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Button } from '@/components/ui/button';
import { FadeIn } from '@/components/ui/fade-in';
import { error as errorHaptic, success as successHaptic } from '@/components/ui/haptics';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import {
  lookupAccount,
  resendConfirmation,
  sendPasswordReset,
  signInWithEmail,
  signInWithProvider,
  signOut,
  signUpWithEmail,
  type AuthResult,
} from '@/features/auth/auth-actions';
import {
  existingAccountNotice,
  isValidEmail,
  isValidPassword,
  loginFailureNotice,
  type AuthNotice,
} from '@/features/auth/auth-logic';
import { continueWithoutAccount, useAuth } from '@/features/auth/auth-store';
import { providerMark } from '@/features/auth/provider-marks';
import { DrawnLogo } from '@/features/onboarding/a-drawn-logo';
import { StepLayout } from '@/features/onboarding/step-layout';
import { useTheme } from '@/hooks/use-theme';
import { isAuthConfigured } from '@/services/supabase';

/** The two pages, plus the "open the link in your e-mail" waiting page. */
type Page = 'login' | 'signup' | 'check-email' | 'forgot' | 'forgot-sent';
type Busy = null | 'email' | 'google' | 'apple' | 'resend' | 'reset';

export type AuthFlowProps = {
  /** A message to show under the form when the page opens (e.g. an expired link sent the student here). */
  initialNotice?: AuthNotice | null;
  /**
   * Position in the onboarding progress (the login is step 2). Absent = the screen a returning
   * student sees after signing out: same look, no progress and no back button.
   */
  step?: number;
  /** Called by the "Continua" button when the student is already signed in (only in the onboarding). */
  onContinue?: () => void;
};

/**
 * Login and sign-up: two pages, each one leading to the other.
 *
 * - **Accedi** asks for e-mail and password. If it is refused, the server is asked what that e-mail
 *   can do: no account → the page offers "Crea un account"; an account made with Google → it points
 *   to the Google button; a password account → "La password non è corretta".
 * - **Registrati** first checks whether the e-mail already has an account, and if so offers "Accedi"
 *   instead of creating a duplicate; otherwise it creates the account and waits for the e-mail link.
 *
 * What was typed in the e-mail field travels with the student from one page to the other. The green
 * header, the fast way in (Google, Apple) and the pinned decision button are the same on both, so
 * switching reads as one screen changing its words, not a different screen.
 */
export function AuthFlow({ step, onContinue, initialNotice = null }: AuthFlowProps) {
  const theme = useTheme();
  const auth = useAuth();
  const reducedMotion = useReducedMotion();

  // A short sideways shake of the form when something is refused: it says "no" faster than a line
  // of red text, and it is skipped for people who asked the system for less motion.
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shake.get() }],
  }));
  const refuse = () => {
    errorHaptic();
    if (reducedMotion) return;
    shake.set(
      withSequence(
        withTiming(-8, { duration: 50 }),
        withTiming(8, { duration: 80 }),
        withTiming(-5, { duration: 70 }),
        withTiming(0, { duration: 50 }),
      ),
    );
  };

  const [page, setPage] = useState<Page>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<Busy>(null);
  const [notice, setNotice] = useState<AuthNotice | null>(initialNotice);
  const [touched, setTouched] = useState(false);

  const signingUp = page === 'signup';
  const emailError = touched && !isValidEmail(email) ? 'Controlla l’indirizzo email.' : null;
  const passwordError = touched && signingUp && !isValidPassword(password) ? 'Almeno 8 caratteri.' : null;

  /** Moves to the other page, keeping the e-mail and dropping everything that belonged to the old one. */
  const goTo = (next: Page) => {
    setPage(next);
    setPassword('');
    setNotice(null);
    setTouched(false);
  };

  const refused = (next: AuthNotice) => {
    refuse();
    setNotice(next);
  };

  /** Outcome of a social sign-in. */
  const handleProvider = (result: AuthResult) => {
    if (result.ok) {
      successHaptic();
      return; // signed in: the session store flips and the root layout (or `onContinue`) takes over
    }
    if (result.code === 'cancelled') return;
    refused({ text: result.message });
  };

  const submitLogin = async () => {
    setTouched(true);
    setNotice(null);
    if (!isValidEmail(email) || password.length === 0) {
      refuse();
      return;
    }
    setBusy('email');
    const result = await signInWithEmail(email, password);
    if (result.ok) {
      successHaptic();
      setBusy(null);
      return;
    }
    if (result.code === 'email-not-confirmed') {
      setBusy(null);
      refuse();
      setPage('check-email');
      return;
    }
    // Refused. "Wrong password" and "no such account" look the same to the login call, so ask.
    const providers = await lookupAccount(email);
    setBusy(null);
    refused(loginFailureNotice(providers, result.message));
  };

  const submitSignup = async () => {
    setTouched(true);
    setNotice(null);
    if (!isValidEmail(email) || !isValidPassword(password)) {
      refuse();
      return;
    }
    setBusy('email');
    // Look before creating: an address that already has an account is sent to "Accedi".
    const providers = await lookupAccount(email);
    if (providers && providers.length > 0) {
      setBusy(null);
      refused(existingAccountNotice(providers));
      return;
    }
    const result = await signUpWithEmail(email, password);
    setBusy(null);
    if (result.ok) {
      successHaptic();
      if ('needsConfirmation' in result) setPage('check-email');
      return;
    }
    if (result.code === 'already-exists') {
      refused(existingAccountNotice(null));
      return;
    }
    refused({ text: result.message });
  };

  const submitForgot = async () => {
    setTouched(true);
    setNotice(null);
    if (!isValidEmail(email)) {
      refuse();
      return;
    }
    setBusy('reset');
    const result = await sendPasswordReset(email);
    setBusy(null);
    if (result.ok) {
      successHaptic();
      setPage('forgot-sent');
      return;
    }
    refused({ text: result.message });
  };

  const provider = async (name: 'google' | 'apple') => {
    setNotice(null);
    setBusy(name);
    handleProvider(await signInWithProvider(name));
    setBusy(null);
  };

  const resend = async () => {
    setNotice(null);
    setBusy('resend');
    const result = await resendConfirmation(email);
    setNotice({
      text: result.ok ? 'Te l’ho rimandata. Controlla anche lo spam.' : result.message,
    });
    setBusy(null);
  };

  // ---- Already inside (onboarding only): don't ask again, just let them go on.
  if (step !== undefined && auth.status === 'signedIn') {
    return (
      <StepLayout
        step={step}
        visual={<DrawnLogo height={72} />}
        title="Sei dentro"
        subtitle={auth.email ? `Hai effettuato l’accesso come ${auth.email}.` : 'Hai effettuato l’accesso.'}
        footer={
          <>
            <Button size="large" label="Continua" onPress={() => onContinue?.()} />
            <Button variant="text" label="Usa un altro account" onPress={() => signOut()} />
          </>
        }>
        <FadeIn delay={200} style={{ alignItems: 'center', paddingTop: theme.spacing.xl }}>
          <Badge>
            <Icon name="check" size={30} strokeWidth={2.2} color={theme.colors.accent} />
          </Badge>
        </FadeIn>
      </StepLayout>
    );
  }

  // ---- Password forgotten: ask for the e-mail, then say the link is on its way.
  if (page === 'forgot') {
    return (
      <StepLayout
        step={step}
        visual={<DrawnLogo height={72} />}
        title="Password dimenticata"
        subtitle="Scrivi la tua email: ti mando un link per sceglierne una nuova."
        footer={
          <>
            <Button
              size="large"
              label={busy === 'reset' ? 'Invio…' : 'Invia il link'}
              disabled={busy !== null || !isAuthConfigured}
              onPress={submitForgot}
            />
            <Button
              variant="text"
              label="Torna ad Accedi"
              disabled={busy !== null}
              onPress={() => goTo('login')}
            />
          </>
        }>
        <FadeIn delay={120}>
          <Animated.View style={[{ gap: theme.spacing.md }, shakeStyle]}>
            <TextField
              label="Email"
              placeholder="nome@università.it"
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                setNotice(null);
              }}
              error={emailError}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              returnKeyType="go"
              onSubmitEditing={submitForgot}
            />
            {notice ? (
              <Text
                accessibilityRole="alert"
                style={{ ...theme.typeV2.footnote, color: theme.colors.danger }}>
                {notice.text}
              </Text>
            ) : null}
          </Animated.View>
        </FadeIn>
      </StepLayout>
    );
  }

  if (page === 'forgot-sent') {
    return (
      <StepLayout
        step={step}
        visual={<DrawnLogo height={72} />}
        title="Controlla la tua email"
        subtitle={`Se esiste un account per ${email.trim()}, ti ho mandato un link per scegliere una nuova password.`}
        footer={
          <>
            <Button size="large" label="Torna ad Accedi" onPress={() => goTo('login')} />
            <Button
              variant="text"
              label={busy === 'reset' ? 'Invio…' : 'Rimanda il link'}
              disabled={busy !== null}
              onPress={submitForgot}
            />
          </>
        }>
        <FadeIn
          delay={200}
          style={{
            alignItems: 'center',
            gap: theme.spacing.lg,
            paddingTop: theme.spacing.xl,
          }}>
          <Badge>
            <Icon name="plan" size={30} strokeWidth={1.9} color={theme.colors.accent} />
          </Badge>
          <Text
            style={{
              ...theme.typeV2.bodySmall,
              color: theme.colors.textMuted,
              textAlign: 'center',
            }}>
            Non lo trovi? Guarda nello spam. Il link vale per poco tempo e va aperto su questo telefono.
          </Text>
        </FadeIn>
      </StepLayout>
    );
  }

  // ---- Waiting for the link in the e-mail.
  if (page === 'check-email') {
    return (
      <StepLayout
        step={step}
        visual={<DrawnLogo height={72} />}
        title="Controlla la tua email"
        subtitle={`Ti ho scritto a ${email.trim()}. Apri il link nel messaggio per confermare l’account.`}
        footer={
          <>
            <Button size="large" label="Ho confermato, accedi" onPress={() => goTo('login')} />
            <Button
              variant="text"
              label={busy === 'resend' ? 'Invio…' : 'Rimanda l’email'}
              disabled={busy !== null}
              onPress={resend}
            />
            <Button variant="text" label="Usa un altro indirizzo" onPress={() => goTo('signup')} />
          </>
        }>
        <FadeIn
          delay={200}
          style={{
            alignItems: 'center',
            gap: theme.spacing.lg,
            paddingTop: theme.spacing.xl,
          }}>
          <Badge>
            <Icon name="plan" size={30} strokeWidth={1.9} color={theme.colors.accent} />
          </Badge>
          <Text
            style={{
              ...theme.typeV2.bodySmall,
              color: theme.colors.textMuted,
              textAlign: 'center',
            }}>
            Non la trovi? Guarda nello spam. Il link vale per poco tempo.
          </Text>
          {notice ? (
            <Text
              accessibilityRole="alert"
              style={{
                ...theme.typeV2.footnote,
                color: theme.colors.textMuted,
              }}>
              {notice.text}
            </Text>
          ) : null}
        </FadeIn>
      </StepLayout>
    );
  }

  const disabled = busy !== null || !isAuthConfigured;

  return (
    <StepLayout
      step={step}
      visual={<DrawnLogo height={72} />}
      title={signingUp ? 'Crea il tuo account' : 'Accedi a Examly'}
      subtitle={
        signingUp
          ? 'Il tuo piano e i tuoi esami restano al sicuro e ti seguono su ogni dispositivo.'
          : 'Ritrova i tuoi esami, il tuo piano e i tuoi progressi.'
      }
      footer={
        <>
          <Button
            size="large"
            label={busy === 'email' ? 'Un attimo…' : signingUp ? 'Crea account' : 'Accedi'}
            disabled={disabled}
            onPress={signingUp ? submitSignup : submitLogin}
          />
          {__DEV__ && !isAuthConfigured ? (
            <Button
              variant="text"
              label="Continua senza account (solo sviluppo)"
              onPress={continueWithoutAccount}
            />
          ) : null}
        </>
      }>
      {!isAuthConfigured ? (
        <Text accessibilityRole="alert" style={{ ...theme.typeV2.footnote, color: theme.colors.danger }}>
          Manca la configurazione di Supabase (EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_ANON_KEY).
        </Text>
      ) : null}

      <FadeIn delay={180} style={{ gap: theme.spacing.md }}>
        <Button
          variant="outline"
          leading={providerMark('google')}
          label={busy === 'google' ? 'Apro Google…' : 'Continua con Google'}
          disabled={disabled}
          onPress={() => provider('google')}
        />
        <Button
          variant="outline"
          leading={providerMark('apple', theme.name === 'dark')}
          label={busy === 'apple' ? 'Apro Apple…' : 'Continua con Apple'}
          disabled={disabled}
          onPress={() => provider('apple')}
        />
      </FadeIn>

      <FadeIn
        delay={240}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.md,
        }}>
        <View
          style={{
            flex: 1,
            height: theme.borderWidth.hairline,
            backgroundColor: theme.colors.border,
          }}
        />
        <Text style={{ ...theme.typeV2.footnote, color: theme.colors.textSubtle }}>
          oppure con la tua email
        </Text>
        <View
          style={{
            flex: 1,
            height: theme.borderWidth.hairline,
            backgroundColor: theme.colors.border,
          }}
        />
      </FadeIn>

      {/* `key` remounts the form on every page change, so the fields come in again with the new words. */}
      <FadeIn key={page} delay={0} duration={320} drift={8}>
        <Animated.View style={[{ gap: theme.spacing.md }, shakeStyle]}>
          <TextField
            label="Email"
            placeholder="nome@università.it"
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              setNotice(null);
            }}
            error={emailError}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="next"
          />
          <TextField
            label="Password"
            placeholder={signingUp ? 'Almeno 8 caratteri' : 'La tua password'}
            value={password}
            onChangeText={(value) => {
              setPassword(value);
              setNotice(null);
            }}
            error={passwordError}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={signingUp ? 'new-password' : 'current-password'}
            textContentType={signingUp ? 'newPassword' : 'password'}
            returnKeyType="go"
            onSubmitEditing={signingUp ? submitSignup : submitLogin}
          />

          {!signingUp ? (
            <Button
              variant="text"
              label="Password dimenticata?"
              disabled={busy !== null}
              onPress={() => goTo('forgot')}
            />
          ) : null}

          {notice ? (
            <FadeIn
              key={notice.text}
              duration={260}
              drift={6}
              style={{ gap: theme.spacing.xs, alignItems: 'flex-start' }}>
              <Text
                accessibilityRole="alert"
                style={{ ...theme.typeV2.footnote, color: theme.colors.danger }}>
                {notice.text}
              </Text>
              {notice.action ? (
                <Button
                  variant="text"
                  label={notice.action.label}
                  onPress={() => goTo(notice.action?.to ?? 'login')}
                />
              ) : null}
            </FadeIn>
          ) : null}
        </Animated.View>
      </FadeIn>

      {/* The way to the other page, always in the same place. */}
      <FadeIn delay={300} style={{ alignItems: 'center', gap: theme.spacing.xs }}>
        <Text style={{ ...theme.typeV2.footnote, color: theme.colors.textSubtle }}>
          {signingUp ? 'Hai già un account?' : 'Non hai ancora un account?'}
        </Text>
        <Button
          variant="text"
          label={signingUp ? 'Accedi' : 'Registrati'}
          disabled={busy !== null}
          onPress={() => goTo(signingUp ? 'login' : 'signup')}
        />
      </FadeIn>
    </StepLayout>
  );
}

/** The soft round tile the "inside" and "check your e-mail" states lead with. */
function Badge({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View
      style={{
        width: 84,
        height: 84,
        borderRadius: 42,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.accentMuted,
      }}>
      {children}
    </View>
  );
}
