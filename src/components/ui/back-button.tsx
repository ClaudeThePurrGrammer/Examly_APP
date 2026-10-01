import { router } from 'expo-router';

import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { useTheme } from '@/hooks/use-theme';

/**
 * The app's one back arrow. Lives here rather than inside `ScreenScaffold`
 * so a screen that keeps the native header (the quiz, presented as a
 * fullScreenModal and therefore given no back button by the stack) can show
 * exactly the same control via `headerLeft`.
 */
export function BackButton() {
  const theme = useTheme();

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel="Indietro"
      hitSlop={8}
      onPress={() => router.back()}
      style={{ padding: theme.spacing.xs }}>
      <Icon name="chevron-left" size={22} color={theme.colors.accent} />
    </PressableScale>
  );
}
