import { ActivityIndicator, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

export type LoadingStateProps = {
  label?: string;
  /** Fills the available space, centered — the default for a whole screen. */
  fill?: boolean;
};

/**
 * The one loading affordance in the app: a small native spinner, never a
 * blank screen. Deliberately plain — no custom spin animation, no shimmer —
 * so it reads as the platform being busy, not as a decoration.
 */
export function LoadingState({ label, fill = true }: LoadingStateProps) {
  const theme = useTheme();

  return (
    <View
      style={[
        {
          alignItems: 'center',
          justifyContent: 'center',
          gap: theme.spacing.md,
          paddingVertical: theme.spacing['3xl'],
        },
        fill && { flex: 1 },
      ]}>
      <ActivityIndicator size="small" color={theme.colors.accent} />
      {label ? (
        <Text variant="caption" tone="muted">
          {label}
        </Text>
      ) : null}
    </View>
  );
}
