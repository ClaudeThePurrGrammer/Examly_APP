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
  | 'arrow-up'
  | 'stop'
  | 'expand'
  | 'copy'
  | 'thumb-up'
  | 'thumb-down'
  | 'search'
  | 'open-full'
  | 'sliders'
  | 'tab-home'
  | 'tab-calendar'
  | 'tab-exams'
  | 'tab-progress'
  | 'more'
  | 'lock'
  | 'trophy'
  | 'camera'
  | 'link'
  | 'crown'
  | 'reset'
  | 'pencil';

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
    case 'arrow-up':
      // The boards' send glyph: a stem and an open chevron, not the paper plane.
      return <Path d="M12 19V5M5.5 11.5L12 5l6.5 6.5" {...p} />;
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
    case 'lock':
      return (
        <>
          <Rect x={5} y={11} width={14} height={9.5} rx={2.2} {...p} />
          <Path d="M8 11V8a4 4 0 0 1 8 0v3" {...p} />
          <Line x1={12} y1={15} x2={12} y2={17} {...p} />
        </>
      );
    case 'trophy':
      return (
        <>
          <Path d="M7.5 4h9v5.2a4.5 4.5 0 0 1-9 0V4Z" {...p} />
          <Path d="M7.5 6H4.8v1.2A3 3 0 0 0 7.8 10.2" {...p} />
          <Path d="M16.5 6h2.7v1.2a3 3 0 0 1-3 3" {...p} />
          <Path d="M12 13.7V17" {...p} />
          <Path d="M8.5 20h7M9.5 20v-1.5a1.5 1.5 0 0 1 1.5-1.5h2a1.5 1.5 0 0 1 1.5 1.5V20" {...p} />
        </>
      );
    case 'camera':
      return (
        <>
          <Path
            d="M4 8.5A2.5 2.5 0 0 1 6.5 6H8l1.1-1.6a1 1 0 0 1 .83-.4h4.14a1 1 0 0 1 .83.4L16 6h1.5A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5v-8Z"
            {...p}
          />
          <Circle cx={12} cy={12.5} r={3.3} {...p} />
        </>
      );
    case 'link':
      return (
        <>
          <Path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1.1 1.1" {...p} />
          <Path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1.1-1.1" {...p} />
        </>
      );
    // The Pro mark: a plain three-point crown, used wherever a feature belongs to Examly Pro.
    case 'crown':
      return (
        <>
          <Path d="M4.5 17 3.5 7.5l5 4L12 5.5l3.5 6 5-4-1 9.5Z" {...p} />
          <Path d="M5.5 20.5h13" {...p} />
        </>
      );
    // "Azzera": an arrow that runs back round to where it started.
    case 'reset':
      return (
        <>
          <Path d="M4.5 9A8 8 0 1 1 4 12" {...p} />
          <Path d="M4.5 4.5V9H9" {...p} />
        </>
      );
    // The pencil of Profilo's header (it used to be drawn there by hand).
    case 'pencil':
      return <Path d="M4 20h4L19 9l-4-4L4 16v4Z" {...p} />;
    // Three filled dots: "Altre azioni" on rows and detail headers.
    case 'more':
      return (
        <>
          <Circle cx={5.5} cy={12} r={1.6} fill={p.stroke} stroke="none" />
          <Circle cx={12} cy={12} r={1.6} fill={p.stroke} stroke="none" />
          <Circle cx={18.5} cy={12} r={1.6} fill={p.stroke} stroke="none" />
        </>
      );
    case 'search':
      return (
        <>
          <Circle cx={11} cy={11} r={6.5} {...p} />
          <Path d="M16 16l4.5 4.5" {...p} />
        </>
      );
    // The v2 "Apri a schermo intero" arrows (Aurey's sheet and orb menu).
    case 'open-full':
      return <Path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" {...p} />;
    case 'sliders':
      return (
        <>
          <Path d="M4 7h9M17 7h3M4 17h3M11 17h9" {...p} />
          <Circle cx={15} cy={7} r={2} {...p} />
          <Circle cx={9} cy={17} r={2} {...p} />
        </>
      );
    // The four v2 tab-bar glyphs, path for path from the boards.
    case 'tab-home':
      return (
        <>
          <Path d="M4 13.5V3.5H20V13.5" {...p} strokeLinejoin="miter" strokeLinecap="square" />
          <Path d="M12 3.5V18.5" {...p} />
          <Path d="M4 13.5A8 10 0 0 1 12 3.5" {...p} />
          <Path d="M12 9.5H20" {...p} />
          <Path d="M4 13.5C7.5 14.2 10.6 15.8 12 18.5C13.4 15.8 16.5 14.2 20 13.5" {...p} />
          <Path d="M3.5 17.2C7 17.8 10.4 19 12 21C13.6 19 17 17.8 20.5 17.2" {...p} />
        </>
      );
    case 'tab-calendar':
      return (
        <>
          <Rect x={3.5} y={5} width={17} height={15.5} rx={1.2} {...p} />
          <Path d="M3.5 9.5H20.5" {...p} />
          <Path d="M8 3V6.5M16 3V6.5" {...p} />
          <Path d="M12 9.5V20.5" {...p} />
          <Path d="M12 15H20.5" {...p} />
          <Path d="M12 20.5A5 5.5 0 0 1 16.7 15" {...p} />
        </>
      );
    case 'tab-exams':
      return (
        <>
          <Path d="M6 3H14.5L18.5 7V21H6Z" {...p} />
          <Path d="M14.5 3V7H18.5" {...p} />
          <Path d="M9 10.5H15.5M9 13.5H13" {...p} />
          <Path d="M9 17.2L10.9 18.8L14.8 15.4" {...p} />
        </>
      );
    case 'tab-progress':
      return (
        <>
          <Path d="M3.5 20.5H20.5" {...p} />
          <Path d="M6.5 20.5V15.5M12 20.5V11.5M17.5 20.5V7" {...p} />
          <Path d="M4 12.5A13 9.5 0 0 1 16.5 3.5" {...p} />
          <Circle cx={19.2} cy={3.6} r={1.1} fill={p.stroke} stroke="none" />
        </>
      );
  }
}
