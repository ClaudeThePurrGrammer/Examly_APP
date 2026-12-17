import type { ReactNode } from 'react';
import { View } from 'react-native';

import type { HapticEvent } from '@/components/ui/haptics';
import { GradientFill } from '@/components/ui/hero';
import { Icon, type IconName } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { Toggle } from '@/components/ui/toggle';
import { useTheme } from '@/hooks/use-theme';

/** Icon column width + row gap — `ListSection` indents its separators by this much to align under the title. */
export const LIST_ROW_LEADING_INSET = 56;
/** Same, for `tileSize="lg"`: 16 padding + 36 tile + 12 gap. */
export const LIST_ROW_LEADING_INSET_LG = 64;

export type ListRowProps = {
  icon?: IconName;
  /**
   * Fills the leading tile with an arbitrary element instead of an icon from
   * the set. Exists so an Aurey row can lead with `AureyMark`, which is a
   * mark and not an icon.
   */
  leading?: ReactNode;
  /**
   * `lg` is the v2 Impostazioni tile: 36pt, radius 12, green gradient, white
   * icon. Opt-in; `sm` keeps the compact tinted tile the other screens use.
   * A section mixing both sizes should pass `leadingInset` to `ListSection`.
   */
  tileSize?: 'sm' | 'lg';
  title: string;
  subtitle?: string;
  /** Trailing value text — a setting's current choice, a version number… */
  value?: string;
  /** Present → the row navigates and shows a chevron. Absent → informational only. */
  onPress?: () => void;
  /** A switch on the right instead of a chevron/value. The row itself doesn't navigate. */
  toggle?: { value: boolean; onValueChange: (next: boolean) => void };
  /** Centered, no icon or chevron — an "Elimina"/"Esci" row, not a navigation one. */
  destructive?: boolean;
  /**
   * Colour of a `destructive` row. Defaults to `danger` (red), which the
   * context menu relies on; v2 Impostazioni asks for `warm` (terracotta).
   */
  tone?: 'danger' | 'warm';
  haptic?: HapticEvent | 'none';
  /**
   * The v2 row of Impostazioni: 15/20 regular title, 56 pt min height (60 with a
   * switch, 64 with a subtitle), separators handled by `ListSection v2`. Implied
   * by `tileSize="lg"`; pass it alone for a tile-less row (Info). Opt-in so the
   * other callers keep their rows.
   */
  v2?: boolean;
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
  tileSize = 'sm',
  title,
  subtitle,
  value,
  onPress,
  toggle,
  destructive = false,
  tone = 'danger',
  haptic = 'none',
  v2: v2Prop = false,
}: ListRowProps) {
  const theme = useTheme();
  const large = tileSize === 'lg';
  const v2 = v2Prop || large;

  if (destructive && v2 && icon) {
    // Board: a left-aligned row with a warm tile, not the centred legacy label.
    return (
      <PressableScale
        onPress={onPress}
        haptic={haptic === 'none' ? 'removed' : haptic}
        accessibilityRole="button"
        android_ripple={{ color: theme.colors.accentMuted }}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.md,
          minHeight: 56,
          paddingVertical: theme.spacing.md,
          paddingHorizontal: theme.spacing.lg,
        }}>
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 12,
            backgroundColor: theme.colors.warmMuted,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Icon name={icon} size={16} strokeWidth={1.8} color={theme.colors.warm} />
        </View>
        <Text
          style={{
            ...theme.typeV2.bodyCompact,
            fontFamily: theme.fontFamily.medium,
            color: theme.colors.warm,
            flex: 1,
          }}>
          {title}
        </Text>
      </PressableScale>
    );
  }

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
        <Text
          variant="bodyMedium"
          style={{ color: tone === 'warm' ? theme.colors.warm : theme.colors.danger }}>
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
        // Board heights: 60 with a switch, 64 with a subtitle, else 56.
        minHeight: v2 ? (toggle ? 60 : subtitle ? 64 : 56) : 48,
      }}>
      {leading || icon ? (
        <View
          style={{
            width: large ? 36 : 28,
            height: large ? 36 : 28,
            borderRadius: large ? 12 : theme.radius.sm,
            backgroundColor: large ? undefined : theme.colors.accentMuted,
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
          }}>
          {large ? <GradientFill gradient={theme.hero.tile} /> : null}
          {leading ??
            (icon ? (
              <Icon
                name={icon}
                size={16}
                strokeWidth={large ? 1.9 : undefined}
                color={large ? theme.colors.onAccentFill : theme.colors.accent}
              />
            ) : null)}
        </View>
      ) : null}

      <View style={{ flex: 1, gap: v2 ? 1 : 2 }}>
        {v2 ? (
          <Text style={{ ...theme.typeV2.bodyCompact, color: theme.colors.text }}>{title}</Text>
        ) : (
          <Text variant="bodyMedium">{title}</Text>
        )}
        {subtitle ? (
          v2 ? (
            <Text style={{ ...theme.typeV2.footnote, color: theme.colors.textSubtle }}>{subtitle}</Text>
          ) : (
            <Text variant="caption" tone="muted">
              {subtitle}
            </Text>
          )
        ) : null}
      </View>

      {value ? (
        v2 ? (
          <Text
            numberOfLines={1}
            style={{
              ...theme.typeV2.bodyCompact,
              color: theme.colors.textMuted,
              fontVariant: ['tabular-nums'],
            }}>
            {value}
          </Text>
        ) : (
          <Text variant="body" tone="muted" numberOfLines={1}>
            {value}
          </Text>
        )
      ) : null}

      {toggle ? (
        <Toggle value={toggle.value} onValueChange={toggle.onValueChange} accessibilityLabel={title} />
      ) : onPress ? (
        <Icon
          name="chevron-right"
          size={16}
          strokeWidth={v2 ? 2 : undefined}
          color={theme.colors.textSubtle}
        />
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
