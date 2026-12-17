import { router } from 'expo-router';

import { AuthFlow } from '@/features/auth/auth-flow';

/**
 * Step 2: the account. Signing in flips the session store; the screen itself
 * shows "Sei dentro" with a Continua button, so the student decides when to
 * move on (and can still read an error or the e-mail notice before that).
 */
export default function AccessoStep() {
  return <AuthFlow step={2} onContinue={() => router.push('/onboarding/semestre')} />;
}
