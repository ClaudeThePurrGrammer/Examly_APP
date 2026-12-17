import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { FadeIn } from '@/components/ui/fade-in';
import { error as errorHaptic, success as successHaptic } from '@/components/ui/haptics';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import {
  cancelPasswordRecovery,
  finishPasswordRecovery,
  startPasswordRecovery,
} from '@/features/auth/auth-actions';
import { newPasswordIssue } from '@/features/auth/auth-logic';
import { DrawnLogo } from '@/features/onboarding/a-drawn-logo';
import { StepLayout } from '@/features/onboarding/step-layout';
import { useTheme } from '@/hooks/use-theme';

type Phase = 'checking' | 'form' | 'invalid';

/**
 * Landing page of `examly://auth/reset?code=…` (the link in the password-reset e-mail). The code is
 * traded for a short recovery session, then the student chooses the new password; only after it is
 * saved does the app open (the root layout keeps it closed while `recovering` is up).
 */
export default function ResetPasswordScreen() {
  const theme = useTheme();
  const { code } = useLocalSearchParams<{ code?: string }>();
  const [phase, setPhase] = useState<Phase>('checking');
  const [message, setMessage] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    startPasswordRecovery(code).then((result) => {
      if (result.ok) setPhase('form');
      else if (result.code === 'invalid-link') {
        // Expired or already used: straight back to the login, which says so.
        router.replace('/auth?link=invalid');
      } else {
        setMessage(result.message);
        setPhase('invalid');
      }
    });
  }, [code]);

  const issue = touched ? newPasswordIssue(password, confirm) : null;

  const save = async () => {
    setTouched(true);
    setMessage(null);
    if (newPasswordIssue(password, confirm)) {
      errorHaptic();
      return;
    }
    setBusy(true);
    const result = await finishPasswordRecovery(password);
    setBusy(false);
    if (result.ok) {
      successHaptic(); // signed in: the root layout takes over
      return;
    }
    errorHaptic();
    setMessage(result.message);
  };

  const backToLogin = async () => {
    await cancelPasswordRecovery();
    router.replace('./index');
  };

  if (phase !== 'form') {
    return (
      <StepLayout
        visual={<DrawnLogo height={72} />}
        title={phase === 'checking' ? 'Un attimo…' : 'Qualcosa non ha funzionato'}
        subtitle={phase === 'checking' ? 'Controllo il link.' : (message ?? 'Riprova tra poco.')}
        footer={
          phase === 'invalid' ? <Button size="large" label="Torna all’accesso" onPress={backToLogin} /> : null
        }>
        {null}
      </StepLayout>
    );
  }

  return (
    <StepLayout
      visual={<DrawnLogo height={72} />}
      title="Nuova password"
      subtitle="Scegli una password che non hai già usato altrove."
      footer={
        <>
          <Button size="large" label={busy ? 'Salvo…' : 'Salva e accedi'} disabled={busy} onPress={save} />
          <Button variant="text" label="Annulla" disabled={busy} onPress={backToLogin} />
        </>
      }>
      <FadeIn delay={120} style={{ gap: theme.spacing.md }}>
        <TextField
          label="Nuova password"
          placeholder="Almeno 8 caratteri"
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            setMessage(null);
          }}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="next"
        />
        <TextField
          label="Ripeti la password"
          placeholder="Scrivila di nuovo"
          value={confirm}
          onChangeText={(value) => {
            setConfirm(value);
            setMessage(null);
          }}
          error={issue}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={save}
        />
        {message ? (
          <Text accessibilityRole="alert" style={{ ...theme.typeV2.footnote, color: theme.colors.danger }}>
            {message}
          </Text>
        ) : null}
      </FadeIn>
    </StepLayout>
  );
}
