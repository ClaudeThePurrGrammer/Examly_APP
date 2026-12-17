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
   * still a hairline border, never a solid alarming fill. `onHero` is the
   * white pill on a green card or scene; `onHeroGhost` its transparent
   * sibling with a glass edge. `warm` is a solid terracotta fill for a
   * confirmation that costs something (delete, leave) — heavier than
   * `danger`'s outline because it sits alone in a sheet, not in a list.
   * `outline` is the card-filled pill with a hairline ("Annulla" in a
   * confirmation sheet).
   */
  variant?: 'primary' | 'secondary' | 'danger' | 'warm' | 'onHero' | 'onHeroGhost' | 'text' | 'outline';
  icon?: IconName;
  /** Icon glyph size and stroke; defaults 18 / the icon set's. The boards use 18/1.9 and 22/1.9. */
  iconSize?: number;
  iconStrokeWidth?: number;
  /** Horizontal padding; default 24. The boards use 20 in the hero and 28 in the error state. */
  contentInset?: number;
  /**
   * Shadow under the white `onHero` pill. Default `hero` is the long-standing one
   * (the topic header carries it); `none` is for the Esami hero card and "Apri
   * Examly", which the boards draw flat; `scene` is the deeper scene-state one.
   * `onHeroGhost` never has a shadow.
   */
  shadow?: 'hero' | 'scene' | 'none';
  /**
   * Opt-in. `large` is the onboarding boards' 56 pt call to action; `text`
   * (variant) is the background-less accent link under it ("Salta per ora").
   * Defaults are unchanged for every existing caller.
   */
  size?: 'large';
};

export function Button({
  label,
  variant = 'primary',
  icon,
  leading,
  size,
  iconSize = 18,
  iconStrokeWidth,
  contentInset,
  shadow,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  const isPrimary = variant === 'primary';
  const isDanger = variant === 'danger';
  const isOnHero = variant === 'onHero';
  const isGhost = variant === 'onHeroGhost';
  const isWarm = variant === 'warm';
  const isText = variant === 'text';
  const isOutline = variant === 'outline';

  // `accentFill`, not `accent`: in dark mode `accent` is the lightened text
  // green, while a filled button keeps the brand green under a white label.
  const background = isPrimary
    ? theme.colors.accentFill
    : isWarm
      ? theme.colors.warm
      : isOnHero
        ? theme.hero.button
        : isGhost
          ? theme.hero.ghostFill
          : isText
            ? 'transparent'
            : isOutline
              ? theme.colors.card
              : theme.colors.muted;
  const foreground = isPrimary
    ? theme.colors.onAccentFill
    : isWarm
      ? theme.colors.onWarm
      : isOnHero
        ? theme.hero.onButton
        : isGhost
          ? theme.hero.on
          : isText
            ? theme.colors.accent
            : isDanger
              ? theme.colors.danger
              : theme.colors.text;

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
          minHeight: size === 'large' ? 56 : isText ? 48 : 52,
          paddingVertical: theme.spacing.md,
          paddingHorizontal: contentInset ?? theme.spacing.xl,
          backgroundColor: background,
          borderRadius: theme.radius.pill,
          // Secondary and danger used to be outlined. They're filled now:
          // a hairline around a pill reads as a disabled control, and depth
          // already separates them from the page (§9.3).
          borderWidth: isDanger || isGhost || isOutline ? theme.borderWidth.hairline : 0,
          borderColor: isGhost
            ? theme.hero.ghostBorder
            : isOutline
              ? theme.colors.border
              : theme.colors.danger,
          opacity: pressed ? 0.85 : 1,
        },
        isPrimary && { boxShadow: theme.elevation.primary },
        // Kept as before for existing callers; the flat boards opt out with `none`.
        isOnHero && shadow !== 'none' && shadow !== 'scene' && { boxShadow: theme.elevation.onHeroButton },
        (isOnHero || isGhost) && shadow === 'scene' && { boxShadow: theme.elevation.onSceneButton },
      ]}
      android_ripple={{ color: theme.colors.accentMuted }}
      {...rest}>
      {leading ??
        (icon ? (
          <View>
            <Icon name={icon} size={iconSize} strokeWidth={iconStrokeWidth} color={foreground} />
          </View>
        ) : null)}
      <Text
        variant="bodyMedium"
        // Ellipsis on the white hero pill: it sits beside other content and must not wrap.
        numberOfLines={isOnHero ? 1 : undefined}
        style={[
          // The boards' label is 16/20 semibold; `bodyMedium` (16/21 medium) stays
          // only for the filled-muted variants that were never moved.
          isPrimary || isOnHero || isGhost || isWarm || isOutline ? theme.typeV2.button : null,
          isText && { ...theme.typeV2.button, fontSize: 15 },
          isOnHero && { flexShrink: 1 },
          { color: foreground },
        ]}>
        {label}
      </Text>
    </PressableScale>
  );
}
