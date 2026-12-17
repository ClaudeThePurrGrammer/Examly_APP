import type { HapticEvent } from '@/components/ui/haptics';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Surface, type SurfaceProps } from '@/components/ui/surface';
import { useTheme } from '@/hooks/use-theme';

export type CardProps = SurfaceProps & {
  /** When set, the card itself becomes tappable — a light spring scale, no other styling assumed. Screens that already wrap `Card` in their own `Pressable` don't need this. */
  onPress?: () => void;
  /** Haptic fired on press. Only meaningful together with `onPress`; defaults to none, per docs/design-language.md §7. */
  haptic?: HapticEvent | 'none';
  /** The v2 white card: hairline in both themes plus the soft `elevation.card` shadow. */
  v2?: boolean;
};

/**
 * Content card used across screens. A thin, semantically-named wrapper over
 * Surface — the border and elevation stay defined once in Surface, this
 * just gives screens a "Card" to reach for with a raised-by-default look
 * (`elevation="sm"` instead of Surface's flat default) and the larger,
 * iOS-like corner radius reserved for cards (docs/design-language.md §2).
 */
export function Card({ elevation = 'sm', onPress, haptic = 'none', v2 = false, style, ...rest }: CardProps) {
  const theme = useTheme();
  const cardStyle = [
    { borderRadius: theme.radius.card },
    v2 && {
      borderWidth: theme.borderWidth.hairline,
      borderColor: theme.colors.border,
      boxShadow: theme.elevation.card,
    },
    style,
  ];
  // v2 cards carry their own shadow; the legacy one would stack on it.
  if (v2) elevation = 'none';

  if (onPress) {
    return (
      <PressableScale
        onPress={onPress}
        haptic={haptic}
        android_ripple={{ color: theme.colors.accentMuted }}>
        <Surface elevation={elevation} style={cardStyle} {...rest} />
      </PressableScale>
    );
  }

  return <Surface elevation={elevation} style={cardStyle} {...rest} />;
}
