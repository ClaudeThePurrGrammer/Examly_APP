import Svg, { G, Path } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';

const SIZE = 210;
// The board draws these lines 1.9 px thick with `vector-effect: non-scaling-stroke`.
// react-native-svg has no such effect, so the width is converted into the 24-unit viewBox.
const STROKE_WIDTH = (1.9 * 24) / SIZE;

/** The six paths of the Home tab icon (DESIGN-SPEC §2.9), the open book. */
function BookPaths() {
  return (
    <>
      <Path d="M4 13.5V3.5H20V13.5" strokeLinejoin="miter" strokeLinecap="square" />
      <Path d="M12 3.5V18.5" />
      <Path d="M4 13.5A8 10 0 0 1 12 3.5" />
      <Path d="M12 9.5H20" />
      <Path d="M4 13.5C7.5 14.2 10.6 15.8 12 18.5C13.4 15.8 16.5 14.2 20 13.5" />
      <Path d="M3.5 17.2C7 17.8 10.4 19 12 21C13.6 19 17 17.8 20.5 17.2" />
    </>
  );
}

/**
 * The embossed book in the corner of Profilo's header: one dark copy nudged
 * down and one light copy nudged up, so the lines read as pressed into the green.
 */
export function BookEmboss() {
  const theme = useTheme();
  const common = { strokeWidth: STROKE_WIDTH, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

  return (
    <Svg
      pointerEvents="none"
      width={SIZE}
      height={SIZE}
      viewBox="0 0 24 24"
      fill="none"
      style={{ position: 'absolute', right: -44, top: 28 }}
      accessible={false}
      importantForAccessibility="no-hide-descendants">
      <G {...common} stroke={theme.hero.embossDark} transform="translate(0 0.22)">
        <BookPaths />
      </G>
      <G {...common} stroke={theme.hero.embossLight} transform="translate(0 -0.12)">
        <BookPaths />
      </G>
    </Svg>
  );
}
