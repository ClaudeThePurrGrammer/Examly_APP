import type { ReactNode } from 'react';
import { Switch, View } from 'react-native';

import type { HapticEvent } from '@/components/ui/haptics';
import { Icon, type IconName } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

/** Icon column width + row gap — `ListSection` indents its separators by this much to align under the title. */
export const LIST_ROW_LEADING_INSET = 56;

export type ListRowProps = {
  icon?: IconName;
  /**
   * Fills the leading tile with an arbitrary element instead of an icon from
   * the set. Exists so an Aurey row can lead with `AureyMark`, which is a
   * mark and not an icon.
   */
  leading?: ReactNode;
  title: string;
  subtitle?: string;
  /** Trailing value text — a setting's current choice, a version number… */
  value?: string;
  /** Present → the row navigates and shows a chevron. Absent → informational only. */
  onPress?: () => void;
  /** A switch on the right instead of a chevron/value. The row itself doesn't navigate. */
  toggle?: { value: boolean; onValueChange: (next: boolean) => void };
  /** Centered, red, no icon or chevron — an "Elimina"/"Esci" row, not a navigation one. */
  destructive?: boolean;
  haptic?: HapticEvent | 'none';
};

/**
 * One row inside a `ListSection` — icon, title, optional subtitle, and
 * exactly one of a trailing value, a chevron (navigation), a switch or the
 * destructive style. Mirrors iOS Impostazioni's row vocabulary rather than
 * inventing a new one per screen.
 */
export function ListRow({
  icon,
  leading,
  title,
  subtitle,
  value,
  onPress,
  toggle,
  destructive = false,
  haptic = 'none',
}: ListRowProps) {
  const theme = useTheme();

  if (destructive) {
    return (
      <PressableScale
        onPress={onPress}
        haptic={haptic === 'none' ? 'removed' : haptic}
        android_ripple={{ color: theme.colors.accentMuted }}
        style={{
          paddingVertical: theme.spacing.md,
          paddingHorizontal: theme.spacing.lg,
          alignItems: 'center',
        }}>
        <Text variant="bodyMedium" style={{ color: theme.colors.danger }}>
          {title}
        </Text>
      </PressableScale>
    );
  }

  const content = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.md,
        paddingVertical: theme.spacing.md,
        paddingHorizontal: theme.spacing.lg,
        minHeight: 48,
      }}>
      {leading || icon ? (
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: theme.radius.sm,
            backgroundColor: theme.colors.accentMuted,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          {leading ?? (icon ? <Icon name={icon} size={16} color={theme.colors.accent} /> : null)}
        </View>
      ) : null}

      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyMedium">{title}</Text>
        {subtitle ? (
          <Text variant="caption" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>

      {value ? (
        <Text variant="body" tone="muted" numberOfLines={1}>
          {value}
        </Text>
      ) : null}

      {toggle ? (
        <Switch
          value={toggle.value}
          onValueChange={toggle.onValueChange}
          accessibilityLabel={title}
          trackColor={{ false: theme.colors.border, true: theme.colors.accentMuted }}
          thumbColor={toggle.value ? theme.colors.accent : theme.colors.card}
        />
      ) : onPress ? (
        <Icon name="chevron-right" size={16} color={theme.colors.textSubtle} />
      ) : null}
    </View>
  );

  if (!onPress) return content;

  return (
    <PressableScale onPress={onPress} haptic={haptic} android_ripple={{ color: theme.colors.accentMuted }}>
      {content}
    </PressableScale>
  );
}
