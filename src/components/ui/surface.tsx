import { View, type ViewProps } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export type SurfaceProps = ViewProps & {
  /** `card` sits above the background, `muted` recedes into it. */
  variant?: 'card' | 'muted';
  /**
   * Hairline outline. Left unset it follows the theme: the dark theme keeps
   * it (a shadow barely reads on a near-black page), the light theme drops
   * it and separates by elevation + background tone instead. Pass an
   * explicit value only where a surface genuinely needs the opposite.
   */
  bordered?: boolean;
  elevation?: 'none' | 'sm' | 'md';
  padded?: boolean;
};

/**
 * The one raised surface in the app. Depth comes from a soft, wide shadow
 * over a tinted page — not from a hairline drawn around every box, which is
 * what made the app read as flat sheets of paper stacked on paper.
 */
export function Surface({
  variant = 'card',
  bordered,
  elevation = 'none',
  padded = true,
  style,
  ...rest
}: SurfaceProps) {
  const theme = useTheme();
  const showBorder = bordered ?? theme.isDark;

  return (
    <View
      style={[
        {
          backgroundColor: variant === 'card' ? theme.colors.card : theme.colors.muted,
          borderRadius: theme.radius.base,
          padding: padded ? theme.spacing.lg : 0,
        },
        showBorder && {
          borderWidth: theme.borderWidth.hairline,
          borderColor: theme.colors.border,
        },
        theme.shadows[elevation],
        style,
      ]}
      {...rest}
    />
  );
}
