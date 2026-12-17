import { Stack } from 'expo-router';

import { useTheme } from '@/hooks/use-theme';

/** The signed-out part of the app: only reachable while there is no session (see the root layout's guards). */
export default function AuthLayout() {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.colors.background },
      }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="callback" />
      <Stack.Screen name="reset" />
    </Stack>
  );
}
