import Svg, { Circle, Line, Path, Polyline, Rect } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';

/**
 * Minimal line-icon set. One stroke weight, one 24px grid, no fills,
 * no emoji anywhere in the UI. Icons inherit the theme text color by default.
 */
export type IconName =
  | 'home'
  | 'calendar'
  | 'exam'
  | 'topic'
  | 'plan'
  | 'progress'
  | 'check'
  | 'chevron-right'
  | 'chevron-left'
  | 'plus'
  | 'close'
  | 'clock'
  | 'trash'
  | 'play'
  | 'pause'
  | 'book'
  | 'sparkle'
  | 'user'
  | 'settings'
  | 'send'
  | 'stop'
  | 'expand'
  | 'copy'
  | 'thumb-up'
  | 'thumb-down';

export type IconProps = {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
};

export function Icon({ name, size = 20, color, strokeWidth = 1.5 }: IconProps) {
  const theme = useTheme();
  const stroke = color ?? theme.colors.text;
  const common = {
    stroke,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none' as const,
  };

  return (
    // Every icon in Examly is decorative: the meaning is always carried by
    // adjacent text, or by the `accessibilityLabel` of the control the icon
    // sits inside (`IconButton`, a close button, a row). Marking them
    // non-accessible keeps VoiceOver/TalkBack from stopping on a shape it
    // has nothing to say about.
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      accessible={false}
      importantForAccessibility="no"
      pointerEvents="none">
      {renderPaths(name, common)}
    </Svg>
  );
}

type StrokeProps = {
  stroke: string;
  strokeWidth: number;
  strokeLinecap: 'round';
  strokeLinejoin: 'round';
  fill: 'none';
};

function renderPaths(name: IconName, p: StrokeProps) {
  switch (name) {
    case 'home':
      return (
        <>
          <Path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8.5Z" {...p} />
          <Path d="M9.5 20v-6h5v6" {...p} />
        </>
      );
    case 'calendar':
      return (
        <>
          <Rect x={3} y={5} width={18} height={16} rx={2} {...p} />
          <Line x1={3} y1={10} x2={21} y2={10} {...p} />
          <Line x1={8} y1={3} x2={8} y2={7} {...p} />
          <Line x1={16} y1={3} x2={16} y2={7} {...p} />
        </>
      );
    case 'exam':
      return (
        <>
          <Path d="M5 4h11l4 4v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z" {...p} />
          <Polyline points="15 4 15 9 20 9" {...p} />
          <Line x1={8} y1={13} x2={15} y2={13} {...p} />
          <Line x1={8} y1={17} x2={13} y2={17} {...p} />
        </>
      );
    case 'topic':
      return (
        <>
          <Path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Z" {...p} />
          <Line x1={8} y1={8} x2={15} y2={8} {...p} />
        </>
      );
    case 'plan':
      return (
        <>
          <Line x1={4} y1={7} x2={20} y2={7} {...p} />
          <Line x1={4} y1={12} x2={20} y2={12} {...p} />
          <Line x1={4} y1={17} x2={14} y2={17} {...p} />
          <Circle cx={18} cy={17} r={2.5} {...p} />
        </>
      );
    case 'progress':
      return (
        <>
          <Line x1={4} y1={20} x2={20} y2={20} {...p} />
          <Line x1={8} y1={20} x2={8} y2={13} {...p} />
          <Line x1={13} y1={20} x2={13} y2={8} {...p} />
          <Line x1={18} y1={20} x2={18} y2={4} {...p} />
        </>
      );
    case 'check':
      return <Polyline points="4 12.5 9.5 18 20 6" {...p} />;
    case 'chevron-right':
      return <Polyline points="9 5 16 12 9 19" {...p} />;
    case 'chevron-left':
      return <Polyline points="15 5 8 12 15 19" {...p} />;
    case 'plus':
      return (
        <>
          <Line x1={12} y1={5} x2={12} y2={19} {...p} />
          <Line x1={5} y1={12} x2={19} y2={12} {...p} />
        </>
      );
    case 'clock':
      return (
        <>
          <Circle cx={12} cy={12} r={8.5} {...p} />
          <Polyline points="12 7 12 12 15.5 14" {...p} />
        </>
      );
    case 'close':
      return (
        <>
          <Line x1={6} y1={6} x2={18} y2={18} {...p} />
          <Line x1={18} y1={6} x2={6} y2={18} {...p} />
        </>
      );
    case 'play':
      return <Path d="M8 5.5 18.5 12 8 18.5V5.5Z" {...p} />;
    case 'pause':
      return (
        <>
          <Line x1={9} y1={5.5} x2={9} y2={18.5} {...p} />
          <Line x1={15} y1={5.5} x2={15} y2={18.5} {...p} />
        </>
      );
    case 'book':
      // An open book: two pages lifting away from a central spine. The old
      // one was two flat-sided halves meeting at the middle, which at tile
      // size read as a rectangle with a line down it. Checked at 96, 36 and
      // 18pt before it went in — the spine dip is what makes it legible at
      // the small end.
      return (
        <>
          <Path
            d="M12 7.6C10.3 6 7.6 5.2 4.6 5.3A1.1 1.1 0 0 0 3.5 6.4V16.9A1.1 1.1 0 0 0 4.6 18C7.6 17.9 10.3 18.7 12 20.3"
            {...p}
          />
          <Path
            d="M12 7.6C13.7 6 16.4 5.2 19.4 5.3A1.1 1.1 0 0 1 20.5 6.4V16.9A1.1 1.1 0 0 1 19.4 18C16.4 17.9 13.7 18.7 12 20.3"
            {...p}
          />
          <Path d="M12 7.6V20.3" {...p} />
        </>
      );
    case 'sparkle':
      return (
        <>
          <Path d="M12 3.5 13.9 9l5.6 2-5.6 2-1.9 5.5L10.1 13 4.5 11l5.6-2L12 3.5Z" {...p} />
          <Path d="M18.5 3v3M20 4.5h-3" {...p} />
        </>
      );
    case 'user':
      return (
        <>
          <Circle cx={12} cy={8.5} r={3.75} {...p} />
          <Path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" {...p} />
        </>
      );
    case 'trash':
      return (
        <>
          <Path d="M5 7h14" {...p} />
          <Path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" {...p} />
          <Path d="M7 7l1 13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1l1-13" {...p} />
          <Path d="M10 11v6M14 11v6" {...p} />
        </>
      );
    case 'settings':
      // A cog, not the ring-with-rays it used to be: at 18pt that read as a
      // sun and sat next to the profile icon saying "luminosità". Eight
      // teeth on an 8-point polygon, generated so they're evenly spaced
      // rather than eyeballed.
      return (
        <>
          <Path
            d="M 10.6 2.6 L 13.4 2.6 L 14.42 5.54 L 14.86 5.72 L 17.65 4.36 L 19.64 6.35 L 18.28 9.14 L 18.46 9.58 L 21.4 10.6 L 21.4 13.4 L 18.46 14.42 L 18.28 14.86 L 19.64 17.65 L 17.65 19.64 L 14.86 18.28 L 14.42 18.46 L 13.4 21.4 L 10.6 21.4 L 9.58 18.46 L 9.14 18.28 L 6.35 19.64 L 4.36 17.65 L 5.72 14.86 L 5.54 14.42 L 2.6 13.4 L 2.6 10.6 L 5.54 9.58 L 5.72 9.14 L 4.36 6.35 L 6.35 4.36 L 9.14 5.72 L 9.58 5.54 Z"
            {...p}
          />
          <Circle cx={12} cy={12} r={3} {...p} />
        </>
      );
    case 'send':
      return <Path d="M3 11 21 3 13 21 11 13 3 11Z" {...p} />;
    case 'stop':
      return <Rect x={7} y={7} width={10} height={10} rx={2} {...p} />;
    case 'expand':
      return (
        <>
          <Path d="M4 9V4h5" {...p} />
          <Path d="M20 9V4h-5" {...p} />
          <Path d="M4 15v5h5" {...p} />
          <Path d="M20 15v5h-5" {...p} />
        </>
      );
    case 'copy':
      return (
        <>
          <Rect x={8} y={8} width={12} height={12} rx={2} {...p} />
          <Path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" {...p} />
        </>
      );
    case 'thumb-up':
      return (
        <>
          <Path d="M8 10v10H5a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1h3Z" {...p} />
          <Path
            d="M8 10l3.5-6.5a1.5 1.5 0 0 1 2.7.9L13.5 9H18a2 2 0 0 1 1.9 2.7l-2 6A2 2 0 0 1 16 19H8"
            {...p}
          />
        </>
      );
    case 'thumb-down':
      return (
        <>
          <Path d="M8 14V4H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h3Z" {...p} />
          <Path
            d="M8 14l3.5 6.5a1.5 1.5 0 0 0 2.7-.9L13.5 15H18a2 2 0 0 0 1.9-2.7l-2-6A2 2 0 0 0 16 5H8"
            {...p}
          />
        </>
      );
  }
}
