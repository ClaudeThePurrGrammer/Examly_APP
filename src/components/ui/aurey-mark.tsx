import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useAureyMarkVariant } from '@/features/aurey/mark-variant-store';
import { StyleMark } from '@/features/aurey/style-mark';
import { useTheme } from '@/hooks/use-theme';

export type AureyMarkProps = {
  size?: number;
  /** Overrides the ink color. Defaults to the theme accent. */
  color?: string;
  /** "Sta pensando": the mark's moving parts turn. Off under Riduci movimento. */
  thinking?: boolean;
  /** Skip the "Aurey" a11y label when adjacent text already names her. */
  decorative?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * Aurey's mark, drawn in the look the student picked in Personalizza (Filo,
 * Scintilla, Fumetto or Alba). Every place that shows Aurey goes through this
 * component, which is why the choice only has to be read here.
 */
export function AureyMark({ size = 32, color, thinking = false, decorative = false, style }: AureyMarkProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const variant = useAureyMarkVariant();
  const ink = color ?? theme.colors.accent;
  // Fumetto is a filled bubble with the spiral cut into it: on the white mark
  // over green the spiral takes the brand green (`accentFill`, not `accent`:
  // in dark `accent` is the light text green, 2.08:1 on the white bubble), on a
  // green mark it takes the cream.
  const bubbleInk = ink === theme.hero.on ? theme.colors.accentFill : theme.colors.onAccent;

  return (
    <View style={style}>
      <StyleMark
        variant={variant}
        size={size}
        color={ink}
        bubbleInk={bubbleInk}
        spinning={thinking && !reducedMotion}
        decorative={decorative}
      />
    </View>
  );
}
