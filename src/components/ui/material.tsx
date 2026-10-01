import { View, type ViewProps } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export type MaterialProps = ViewProps;

function opacityToHex(opacity: number): string {
  return Math.round(opacity * 255)
    .toString(16)
    .padStart(2, '0');
}

/**
 * The surface behind bars and sheets — the tab bar, the compact header bar,
 * Aurey's sheet and launcher.
 *
 * It used to be a glass/blur material (Liquid Glass on iOS 26+, `BlurView`
 * below it, a tinted fallback on Android). That's gone: blurred content
 * behind a bar reads as a smudge, not as a material, and a tab bar you can
 * half-read a list through looks like a rendering bug rather than a
 * finish. This is now one honest, near-opaque card-colored surface on every
 * platform — same component, same call sites, no per-platform branching.
 */
export function Material({ style, children, ...rest }: MaterialProps) {
  const theme = useTheme();

  return (
    <View
      style={[
        { backgroundColor: `${theme.colors.card}${opacityToHex(theme.materials.barOpacity)}` },
        style,
      ]}
      {...rest}>
      {children}
    </View>
  );
}
