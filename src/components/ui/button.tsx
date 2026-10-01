import type { ReactNode } from 'react';
import { View, type PressableProps } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

export type ButtonProps = Omit<PressableProps, 'style'> & {
  label: string;
  /**
   * Replaces `icon` with an arbitrary element. Exists for one reason: Aurey
   * is represented by her own mark, never by an icon from the set, so an
   * "Apri Aurey"-style button needs to lead with `AureyMark`.
   */
  leading?: ReactNode;
  /**
   * `primary` is the accent-filled call to action, `secondary` is outlined,
   * `danger` is outlined in the danger token for a destructive action —
   * still a hairline border, never a solid alarming fill.
   */
  variant?: 'primary' | 'secondary' | 'danger';
  icon?: IconName;
};

export function Button({ label, variant = 'primary', icon, leading, ...rest }: ButtonProps) {
  const theme = useTheme();
  const isPrimary = variant === 'primary';
  const isDanger = variant === 'danger';

  const background = isPrimary ? theme.colors.accent : theme.colors.muted;
  const foreground = isPrimary ? theme.colors.onAccent : isDanger ? theme.colors.danger : theme.colors.text;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      // Native feedback: a restrained press state plus a light spring scale, never a glow or a bounce.
      style={({ pressed }) => [
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: theme.spacing.sm,
          // A call to action is a 52pt pill, not a text label with padding.
          minHeight: 52,
          paddingVertical: theme.spacing.md,
          paddingHorizontal: theme.spacing.xl,
          backgroundColor: background,
          borderRadius: theme.radius.pill,
          // Secondary and danger used to be outlined. They're filled now:
          // a hairline around a pill reads as a disabled control, and depth
          // already separates them from the page (§9.3).
          borderWidth: isDanger ? theme.borderWidth.hairline : 0,
          borderColor: theme.colors.danger,
          opacity: pressed ? 0.85 : 1,
        },
        isPrimary && theme.shadows.sm,
      ]}
      android_ripple={{ color: theme.colors.accentMuted }}
      {...rest}>
      {leading ?? (
        icon ? (
          <View>
            <Icon name={icon} size={18} color={foreground} />
          </View>
        ) : null
      )}
      <Text variant="bodyMedium" style={{ color: foreground }}>
        {label}
      </Text>
    </PressableScale>
  );
}
