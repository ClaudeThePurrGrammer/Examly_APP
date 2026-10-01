import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

/**
 * `warm` is the terracotta family (theme token `warm`): only an argomento
 * behind its exam, a deadline that's close, or a skipped session. `warning`
 * stays for genuine "something needs a decision" amber — see theme.ts.
 */
export type BadgeTone = 'accent' | 'neutral' | 'warm' | 'warning' | 'success';

export type BadgeProps = { label: string; tone?: BadgeTone };

/** Small status label — a pill, like everything else that reads as a token. */
export function Badge({ label, tone = 'neutral' }: BadgeProps) {
  const theme = useTheme();

  const palette: Record<BadgeTone, { background: string; foreground: string }> = {
    accent: { background: theme.colors.accentMuted, foreground: theme.colors.accent },
    neutral: { background: theme.colors.muted, foreground: theme.colors.textMuted },
    warm: { background: theme.colors.warmMuted, foreground: theme.colors.warm },
    warning: { background: `${theme.colors.warning}1f`, foreground: theme.colors.warning },
    success: { background: `${theme.colors.success}1f`, foreground: theme.colors.success },
  };
  const { background, foreground } = palette[tone];

  return (
    <View
      style={{
        alignSelf: 'flex-start',
        paddingHorizontal: theme.spacing.sm,
        paddingVertical: 3,
        borderRadius: theme.radius.pill,
        backgroundColor: background,
      }}>
      <Text variant="label" style={{ color: foreground }}>
        {label}
      </Text>
    </View>
  );
}
