import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

export type SectionHeaderProps = {
  icon?: IconName;
  /** Overrides `icon` with an element — used for Aurey, who has a mark, not an icon. */
  leading?: ReactNode;
  title: string;
  actionLabel?: string;
  onAction?: () => void;
};

/** Eyebrow row above a Home/screen section, with an optional trailing action. */
export function SectionHeader({ icon, leading, title, actionLabel, onAction }: SectionHeaderProps) {
  const theme = useTheme();

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
      {leading ?? (icon ? <Icon name={icon} size={15} color={theme.colors.accent} /> : null)}
      {/* Uppercased in style so assistive tech still reads a word, not letters. */}
      <Text variant="label" tone="muted" style={{ flex: 1, textTransform: 'uppercase' }}>
        {title}
      </Text>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          onPress={onAction}
          hitSlop={14}>
          <Text variant="label" tone="accent" style={{ textTransform: 'uppercase' }}>
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
