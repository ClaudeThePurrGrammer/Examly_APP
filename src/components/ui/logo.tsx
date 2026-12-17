import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

export type LogoVariant = 'icon' | 'full';

export type LogoProps = {
  /** `icon` is the symbol alone; `full` is the symbol with the "Examly" wordmark. */
  variant?: LogoVariant;
  /** Rendered height in px. Width follows the symbol's own aspect ratio. */
  size?: number;
  /** Override the ink color. Defaults to the theme accent. */
  color?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * The Examly mark, drawn as a vector with react-native-svg.
 *
 * It is resolution-independent: sharp at any size and pixel density, with no
 * PNG upscaling. The color comes from the active theme, so it follows the
 * light / dark toggle automatically.
 */

// Symbol geometry (viewBox 60 60 880 950). Exported so other components can
// derive a shape from the real mark instead of shipping a second drawing of
// it — see `EmptyState`, which reuses the frame, spine and page curves.
export const LOGO_VIEWBOX = '60 60 880 950';
export const LOGO_ASPECT_RATIO = 880 / 950;
export const LOGO_STROKE = 44;

export const LOGO_FRAME = 'M110,662 L110,110 L890,110 L890,662';
export const LOGO_SPINE = 'M500,110 L500,775';
export const LOGO_SPIRAL =
  'M110,650 A390,540 0 0 1 500,110 A390,290 0 0 1 890,400 A240,250 0 0 1 650,650 A150,160 0 0 1 500,490 A75,90 0 0 1 575,400';

const VIEWBOX = LOGO_VIEWBOX;
const ASPECT_RATIO = LOGO_ASPECT_RATIO;
const STROKE = LOGO_STROKE;

const FRAME = LOGO_FRAME;
const SPINE = LOGO_SPINE;
export const GRID =
  'M500,400 L890,400 M650,400 L650,650 M500,490 L650,490 M575,400 L575,490';
const SPIRAL = LOGO_SPIRAL;
export const LOGO_PAGES = [
  'M110,650 C270,680 440,740 500,835',
  'M890,650 C730,680 560,740 500,835',
  'M150,700 L112,790 C285,803 440,845 497,902',
  'M850,700 L888,790 C715,803 560,845 503,902',
  'M130,830 L112,925 C300,922 440,935 500,975',
  'M870,830 L888,925 C700,922 560,935 500,975',
];

const PAGES = LOGO_PAGES;

// Filled book gutter: binds the spine and every page layer into one centre,
// fanning out towards the bottom as in the original brand mark.
export const GUTTER = `M${500 - STROKE / 2},765 L${500 + STROKE / 2},765 C${502 + STROKE / 2},845 538,900 588,934 C552,948 518,966 500,986 C482,966 448,948 412,934 C462,900 ${498 - STROKE / 2},845 ${500 - STROKE / 2},765 Z`;

const DEFAULT_SIZE: Record<LogoVariant, number> = { icon: 32, full: 32 };

function LogoSymbol({ height, color }: { height: number; color: string }) {
  return (
    <Svg width={height * ASPECT_RATIO} height={height} viewBox={VIEWBOX}>
      <Path
        d={FRAME}
        fill="none"
        stroke={color}
        strokeWidth={STROKE}
        strokeLinejoin="miter"
        strokeLinecap="square"
      />
      <Path d={SPINE} fill="none" stroke={color} strokeWidth={STROKE} />
      <Path d={GRID} fill="none" stroke={color} strokeWidth={STROKE} />
      <Path d={SPIRAL} fill="none" stroke={color} strokeWidth={STROKE} />
      {PAGES.map((d) => (
        <Path
          key={d}
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      <Path d={GUTTER} fill={color} />
    </Svg>
  );
}

export function Logo({ variant = 'icon', size, color, style }: LogoProps) {
  const theme = useTheme();
  const height = size ?? DEFAULT_SIZE[variant];
  const ink = color ?? theme.colors.accent;

  if (variant === 'icon') {
    return (
      <View accessible accessibilityRole="image" accessibilityLabel="Examly" style={style}>
        <LogoSymbol height={height} color={ink} />
      </View>
    );
  }

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="Examly"
      style={[{ flexDirection: 'row', alignItems: 'center', gap: height * 0.3 }, style]}
    >
      <LogoSymbol height={height} color={ink} />
      <Text
        style={{
          fontFamily: theme.fontFamily.bold,
          fontSize: height * 0.72,
          lineHeight: height,
          letterSpacing: -0.02 * height,
          color: theme.colors.text,
        }}
      >
        Examly
      </Text>
    </View>
  );
}
