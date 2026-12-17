import type { PressableProps } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { useTheme } from '@/hooks/use-theme';

export type IconButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  icon: IconName;
  /** Accessibility label — this button has no visible text. */
  label: string;
  size?: number;
  /** Stroke of the glyph. Opt-in: unset keeps the icon set's 1.5 (glass tones keep their 1.9). */
  strokeWidth?: number;
  /** Circle diameter, for where the board wants 44 on an accent button (default 42, glass 44). */
  diameter?: number;
  /**
   * `accent` is the default: an accent wash with an accent glyph, which is
   * what makes the header actions read as Examly's own controls rather than
   * as the platform's grey furniture. `neutral` is for a control that must
   * not compete with the accent action beside it. `glass` is the 44 pt
   * translucent circle that sits on the green v2 surfaces (back, menu).
   */
  tone?: 'accent' | 'neutral' | 'glass' | 'onHeader';
};

/**
 * Circular button for a single icon action (add, profile, settings, the
 * calendar's month arrows).
 *
 * The size is fixed rather than derived from padding so that every one of
 * them is the same circle: when "+" was padding-sized and its neighbours
 * were built separately, the three header buttons ended up different shapes
 * sitting at different heights. It also clears the 44pt touch target on its
 * own, with `hitSlop` as margin rather than as the whole target.
 *
 * Props pass through to the `Pressable`, so `<Link asChild>` can wrap one
 * and hand it an `onPress` — a navigating icon button is this component,
 * never a second copy of it.
 */
export function IconButton({
  icon,
  label,
  size = 18,
  strokeWidth,
  diameter,
  tone = 'accent',
  ...rest
}: IconButtonProps) {
  const theme = useTheme();
  const isAccent = tone === 'accent';
  // `onHeader` is the same 44 pt control over a green detail header: a dark
  // wash instead of the light glass, so it reads on the header's lightest corner.
  const isGlass = tone === 'glass' || tone === 'onHeader';

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      android_ripple={{ color: theme.colors.accentMuted, radius: 21 }}
      // Press feedback is PressableScale's .97 squeeze (100 ms in, 160 ms out),
      // not a fade: the same answer to a touch as every other tappable surface.
      style={({ pressed }) => ({
        width: diameter ?? (isGlass ? 44 : 42),
        height: diameter ?? (isGlass ? 44 : 42),
        borderRadius: theme.radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        ...(isGlass && {
          backgroundColor: tone === 'onHeader' ? theme.hero.backOnHeader : theme.hero.glassFill,
          borderWidth: theme.borderWidth.hairline,
          borderColor: tone === 'onHeader' ? 'transparent' : theme.hero.glassBorder,
          boxShadow: tone === 'onHeader' ? undefined : theme.hero.glassHighlight,
        }),
        ...(!isGlass && {
          backgroundColor: isAccent
            ? theme.colors.accentMuted
            : pressed
              ? theme.colors.muted
              : theme.colors.card,
          // The accent wash is already the shape; a hairline on top of it only
          // adds a second edge. Neutral keeps one, since it has no fill to
          // separate it from the page.
          borderWidth: isAccent ? 0 : theme.borderWidth.hairline,
          borderColor: theme.colors.border,
        }),
      })}
      {...rest}>
      <Icon
        name={icon}
        size={isGlass ? 20 : size}
        strokeWidth={strokeWidth ?? (isGlass ? 1.9 : undefined)}
        color={isGlass ? theme.hero.on : isAccent ? theme.colors.accent : theme.colors.text}
      />
    </PressableScale>
  );
}
