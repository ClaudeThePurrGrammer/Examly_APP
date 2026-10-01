import { memo } from 'react';
import { View } from 'react-native';

import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

export type TopicRowProps = {
  title: string;
  /** Shown under the title — e.g. the course, when a list spans several exams. */
  subtitle?: string;
  /** 0–100. */
  masteryPercent: number;
  statusLabel: string;
  statusTone: BadgeTone;
  onPress?: () => void;
  /** Opens a contextual menu with the row's primary actions. */
  onLongPress?: () => void;
  showDivider?: boolean;
};

/**
 * One argomento in an exam's list: name, status, mastery, tap to open.
 * Memoized — this row (with its own `PressableScale` spring) can appear
 * dozens of times in `Progressi`'s aggregate topic list, so it shouldn't
 * re-render just because an unrelated sibling section re-rendered.
 */
export const TopicRow = memo(function TopicRow({
  title,
  subtitle,
  masteryPercent,
  statusLabel,
  statusTone,
  onPress,
  onLongPress,
  showDivider = false,
}: TopicRowProps) {
  const theme = useTheme();

  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={
        onPress ? `${title}${subtitle ? `, ${subtitle}` : ''}, ${statusLabel}, ${masteryPercent}%` : undefined
      }
      android_ripple={onPress ? { color: theme.colors.accentMuted } : undefined}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.md,
        paddingVertical: theme.spacing.md,
        paddingHorizontal: theme.spacing.lg,
        borderTopWidth: showDivider ? theme.borderWidth.hairline : 0,
        borderTopColor: theme.colors.border,
        opacity: pressed ? 0.7 : 1,
      })}>
      <View style={{ flex: 1, gap: theme.spacing.xs }}>
        <Text variant="bodyMedium">{title}</Text>
        {subtitle ? (
          <Text variant="caption" tone="muted">
            {subtitle}
          </Text>
        ) : null}
        <Badge label={statusLabel} tone={statusTone} />
      </View>
      <Text variant="bodyMedium" tone="muted">
        {masteryPercent}%
      </Text>
      {onPress ? <Icon name="chevron-right" size={16} color={theme.colors.textSubtle} /> : null}
    </PressableScale>
  );
});
