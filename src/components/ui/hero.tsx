import { useId, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { GradientToken, Hero } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** React's ids contain colons, which break `url(#…)` references on web. */
function useSvgId() {
  return `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
}

/**
 * A CSS `linear-gradient(<angle>deg, …)` drawn with react-native-svg.
 *
 * `userSpaceOnUse` with the measured size, not `objectBoundingBox`: in
 * bounding-box units the angle is stretched with the rectangle, so a 145deg
 * card would come out at a different slope than the board. The end points
 * are the CSS gradient line (DESIGN-SPEC §1.6). Nothing renders until the
 * first layout, which is one frame and invisible behind the FadeIn.
 */
/**
 * react-native-svg on iOS drops the alpha of an 8-digit hex (`#1e6f4c1a` paints as solid
 * `#1e6f4c`), so a stop's alpha goes to `stopOpacity` instead.
 */
function splitAlpha(color: string): { color: string; opacity: number } {
  const match = /^#([0-9a-f]{6})([0-9a-f]{2})$/i.exec(color);
  return match ? { color: `#${match[1]}`, opacity: parseInt(match[2], 16) / 255 } : { color, opacity: 1 };
}

export function GradientFill({ gradient }: { gradient: GradientToken }) {
  const id = useSvgId();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const { w, h } = size;
  const theta = (gradient.angle * Math.PI) / 180;
  const half = (Math.abs(w * Math.sin(theta)) + Math.abs(h * Math.cos(theta))) / 2;
  const dx = Math.sin(theta) * half;
  const dy = Math.cos(theta) * half;

  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={(event) =>
        setSize({ w: event.nativeEvent.layout.width, h: event.nativeEvent.layout.height })
      }>
      {w > 0 ? (
        <Svg width={w} height={h}>
          <Defs>
            <LinearGradient
              id={id}
              gradientUnits="userSpaceOnUse"
              x1={w / 2 - dx}
              y1={h / 2 + dy}
              x2={w / 2 + dx}
              y2={h / 2 - dy}>
              {gradient.stops.map(([offset, color]) => {
                const stop = splitAlpha(color);
                return (
                  <Stop key={offset} offset={offset} stopColor={stop.color} stopOpacity={stop.opacity} />
                );
              })}
            </LinearGradient>
          </Defs>
          <Rect width={w} height={h} fill={`url(#${id})`} />
        </Svg>
      ) : null}
    </View>
  );
}

/** A soft radial glow, the two "halos" of the green scenes. */
function Halo({
  size,
  color,
  opacity,
  style,
  stop = 0.68,
}: {
  size: number;
  color: string;
  opacity: number;
  style: ViewStyle;
  stop?: number;
}) {
  const id = useSvgId();
  return (
    <Svg pointerEvents="none" width={size} height={size} style={[{ position: 'absolute' }, style]}>
      <Defs>
        {/* CSS `circle` is farthest-corner: the radius is the half-diagonal, 70.71% of the side.
            With r=50% the glow came out ~30% shorter than the boards. */}
        <RadialGradient id={id} cx="50%" cy="50%" r="70.71%">
          <Stop offset="0" stopColor={color} stopOpacity={opacity} />
          <Stop offset={stop} stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
    </Svg>
  );
}

export type HeroCardProps = ViewProps & {
  /** `heroCard` for Home and Calendario, `hero` for Esami and Progressi. */
  shadow?: 'heroCard' | 'hero';
  style?: StyleProp<ViewStyle>;
};

/**
 * The green card (radius 20). Two layers on purpose: the outer view carries
 * the shadow, the inner one clips the gradient to the corners — with one
 * layer, `overflow: hidden` would clip the shadow away on iOS.
 */
export function HeroCard({ shadow = 'heroCard', style, children, ...rest }: HeroCardProps) {
  const theme = useTheme();
  return (
    <View style={{ borderRadius: theme.radius.card, boxShadow: theme.elevation[shadow] }} {...rest}>
      <View style={[{ borderRadius: theme.radius.card, overflow: 'hidden' }, style]}>
        <GradientFill gradient={theme.hero.card} />
        {children}
      </View>
    </View>
  );
}

export type HeroSceneProps = ViewProps & {
  /**
   * `default` is the scene of Sessione and the error states. The others are the
   * onboarding steps' halo layouts (`hero.halos`), each read off its board.
   */
  halos?: 'default' | keyof typeof Hero.halos;
};

/** Full-screen green scene: the 160deg gradient plus its halos. */
export function HeroScene({ style, children, halos = 'default', ...rest }: HeroSceneProps) {
  const theme = useTheme();
  return (
    <View style={[{ flex: 1, overflow: 'hidden' }, style]} {...rest}>
      <GradientFill gradient={theme.hero.scene} />
      {halos === 'default' ? (
        <>
          <Halo
            size={380}
            color={theme.hero.haloLight.color}
            opacity={theme.hero.haloLight.opacity}
            style={{ top: -120, right: -120 }}
          />
          <Halo
            size={420}
            color={theme.hero.haloMint.color}
            opacity={theme.hero.haloMint.opacity}
            style={{ bottom: -160, left: -140 }}
          />
        </>
      ) : (
        theme.hero.halos[halos].map((h) => {
          const { size, color, opacity, stop, ...edges } = h;
          return (
            <Halo
              key={`${size}-${color}`}
              size={size}
              color={color}
              opacity={opacity}
              stop={stop}
              style={edges}
            />
          );
        })
      )}
      {children}
    </View>
  );
}

export type HeroHeaderProps = ViewProps & {
  /**
   * Impostazioni's header uses the 160deg four-stop scene gradient plus a halo
   * (board), while Esame / Argomento / Profilo use the two-stop 150deg one.
   * Height is not a prop: callers set it with `paddingTop` (Profilo's 120).
   */
  scene?: boolean;
};

/**
 * The green header of the detail pages (exam, topic): square on top, 32 pt
 * radius at the bottom. Two layers for the same reason as `HeroCard`.
 */
export function HeroHeader({ style, children, scene = false, ...rest }: HeroHeaderProps) {
  const theme = useTheme();
  const corners = { borderBottomLeftRadius: theme.radius.hero, borderBottomRightRadius: theme.radius.hero };
  return (
    <View style={[corners, { boxShadow: theme.elevation.hero }]} {...rest}>
      <View style={[corners, { overflow: 'hidden' }, style]}>
        <GradientFill gradient={scene ? theme.hero.scene : theme.hero.header} />
        {scene ? (
          <Halo
            size={340}
            color={theme.hero.haloLight.color}
            opacity={theme.hero.haloLight.opacity}
            style={{ top: -120, right: -100 }}
          />
        ) : null}
        {children}
      </View>
    </View>
  );
}
