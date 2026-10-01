import { Pressable, type PressableProps } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { useTheme } from '@/hooks/use-theme';

export type IconButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  icon: IconName;
  /** Accessibility label — this button has no visible text. */
  label: string;
  size?: number;
  /**
   * `accent` is the default: an accent wash with an accent glyph, which is
   * what makes the header actions read as Examly's own controls rather than
   * as the platform's grey furniture. `neutral` is for a control that must
   * not compete with the accent action beside it.
   */
  tone?: 'accent' | 'neutral';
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
export function IconButton({ icon, label, size = 18, tone = 'accent', ...rest }: IconButtonProps) {
  const theme = useTheme();
  const isAccent = tone === 'accent';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      android_ripple={{ color: theme.colors.accentMuted, radius: 21 }}
      style={({ pressed }) => ({
        width: 42,
        height: 42,
        borderRadius: theme.radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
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
        opacity: pressed && isAccent ? 0.7 : 1,
      })}
      {...rest}>
      <Icon name={icon} size={size} color={isAccent ? theme.colors.accent : theme.colors.text} />
    </Pressable>
  );
}
