import { useLocalSearchParams } from 'expo-router';

import { AuthFlow } from '@/features/auth/auth-flow';

/** Login for a student who already did the onboarding (signed out, or a new phone). */
export default function AuthScreen() {
  // An e-mail link (confirmation or password reset) that no longer works sends the student here.
  const { link } = useLocalSearchParams<{ link?: string }>();
  return (
    <AuthFlow
      initialNotice={
        link === 'invalid' ? { text: 'Il link non è valido o è scaduto. Richiedine uno nuovo.' } : null
      }
    />
  );
}
