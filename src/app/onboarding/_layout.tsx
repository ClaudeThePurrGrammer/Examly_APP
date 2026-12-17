import { Stack } from 'expo-router';

import { OnboardingProvider } from '@/features/onboarding/onboarding-context';
import { useTheme } from '@/hooks/use-theme';

export default function OnboardingLayout() {
  const theme = useTheme();

  return (
    <OnboardingProvider>
      {/*
        Headerless stack: each step draws its own progress and copy.
        Back stays native — iOS swipe and the Android hardware button both
        walk back through the steps without any custom handling.
      */}
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
        }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="accesso" />
        <Stack.Screen name="semestre" />
        <Stack.Screen name="studio" />
        <Stack.Screen name="aurey" />
        <Stack.Screen name="pronto" />
      </Stack>
    </OnboardingProvider>
  );
}
