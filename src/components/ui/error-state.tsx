import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

export type ErrorStateProps = {
  title?: string;
  description?: string;
  onRetry?: () => void;
};

/**
 * The one "something went wrong" surface in the app — a clear message and,
 * where recoverable, a retry. Every screen that can fail to load shows this
 * instead of a silent crash or an empty, unexplained screen.
 */
export function ErrorState({
  title = 'Qualcosa non ha funzionato',
  description = 'Riprova: i tuoi dati restano al sicuro su questo dispositivo.',
  onRetry,
}: ErrorStateProps) {
  const theme = useTheme();

  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.spacing.md,
        paddingHorizontal: theme.spacing.xl,
        paddingVertical: theme.spacing['3xl'],
      }}>
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: theme.radius.lg,
          backgroundColor: theme.colors.muted,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Icon name="close" size={22} color={theme.colors.textMuted} />
      </View>
      <View style={{ gap: theme.spacing.xs }}>
        <Text variant="heading" style={{ textAlign: 'center' }}>
          {title}
        </Text>
        <Text variant="body" tone="muted" style={{ textAlign: 'center' }}>
          {description}
        </Text>
      </View>
      {onRetry ? <Button label="Riprova" variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}
