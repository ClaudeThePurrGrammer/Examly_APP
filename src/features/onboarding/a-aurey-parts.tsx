import { useEffect, useId, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { GradientFill } from '@/components/ui/hero';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { Appear, Glyph, type GlyphName } from '@/features/onboarding/onboarding-ui';
import { useTheme } from '@/hooks/use-theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const SPIRAL =
  'M50,50 A3,3 0 0 1 56,50 A6,6 0 0 1 44,50 A9,9 0 0 1 62,50 A12,12 0 0 1 38,50 A15,15 0 0 1 68,50 A18,18 0 0 1 32,50';
const DOT = 'M27.6,50 a4.4,4.4 0 1 0 8.8,0 a4.4,4.4 0 1 0 -8.8,0';
/** Six half-circles, radii 3..18: pi * 63 ≈ 198; one dash a little longer covers the whole spiral. */
const SPIRAL_DASH = 200;

/**
 * Aurey's mark as the onboarding boards draw it: the spiral plus its end dot.
 * With `draw`, the spiral traces itself (1100 ms after 350 ms) and the dot
 * fades in at 900 ms, once, on mount.
 */
export function SpiralMark({ size, color, draw = false }: { size: number; color: string; draw?: boolean }) {
  const reducedMotion = useReducedMotion();
  const animate = draw && !reducedMotion;
  const theme = useTheme();
  const trace = useSharedValue(animate ? 0 : 1);
  const dot = useSharedValue(animate ? 0 : 1);

  useEffect(() => {
    if (!animate) return;
    trace.set(withDelay(350, withTiming(1, { duration: 1100, easing: theme.motion.easing.out })));
    dot.set(withDelay(900, withTiming(1, { duration: 700, easing: theme.motion.easing.press })));
    // Runs once at mount of this dedicated component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pathProps = useAnimatedProps(() => ({ strokeDashoffset: SPIRAL_DASH * (1 - trace.value) }));
  const dotProps = useAnimatedProps(() => ({ opacity: dot.value }));

  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="Aurey">
      <G transform="translate(50 50) scale(1.5) translate(-50 -51.5)">
        <AnimatedPath
          d={SPIRAL}
          stroke={color}
          strokeWidth={4.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          strokeDasharray={SPIRAL_DASH}
          animatedProps={pathProps}
        />
        <AnimatedPath d={DOT} fill={color} animatedProps={dotProps} />
      </G>
    </Svg>
  );
}

/** A 28 pt (or any size) green orb carrying the mark: Aurey's avatar next to her answers. */
export function OrbAvatar({ size, markSize }: { size: number; markSize: number }) {
  const theme = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: theme.radius.pill,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <GradientFill gradient={theme.hero.orb} />
      <SpiralMark size={markSize} color={theme.hero.on} />
    </View>
  );
}

// ---------------------------------------------------------------------------
// Header scene
// ---------------------------------------------------------------------------

const RIPPLE_MS = 3600;

/** One expanding ring. It shows its "from" state during its delay, as the board's `backwards` fill does. */
function Ripple({ delay }: { delay: number }) {
  const theme = useTheme();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(
      withDelay(
        delay,
        withRepeat(withTiming(1, { duration: RIPPLE_MS, easing: theme.motion.easing.press }), -1, false),
      ),
    );
    return () => cancelAnimation(progress);
    // Runs once at mount of this dedicated component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const style = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - progress.value),
    transform: [{ scale: 0.62 + 0.88 * progress.value }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          width: 140,
          height: 140,
          borderRadius: theme.radius.pill,
          borderWidth: theme.borderWidth.medium,
          borderColor: theme.hero.rippleBorder,
        },
        style,
      ]}
    />
  );
}

/**
 * The 112 pt orb's face, `radial-gradient(circle at 34% 26%, white .30, white .08 62%)`.
 * CSS `circle` is farthest-corner, so the radius is the distance from the focus to the
 * far corner of the square (about 0.99 of its side here).
 */
function OrbFace({ size }: { size: number }) {
  const theme = useTheme();
  const id = `of${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const cx = size * 0.34;
  const cy = size * 0.26;
  const r = Math.hypot(size - cx, size - cy);

  return (
    <Svg
      pointerEvents="none"
      width="100%"
      height="100%"
      viewBox={`0 0 ${size} ${size}`}
      style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id={id} gradientUnits="userSpaceOnUse" cx={cx} cy={cy} r={r}>
          <Stop offset="0" stopColor={theme.hero.on} stopOpacity={0.3} />
          <Stop offset="0.62" stopColor={theme.hero.on} stopOpacity={0.08} />
          <Stop offset="1" stopColor={theme.hero.on} stopOpacity={0.08} />
        </RadialGradient>
      </Defs>
      <Rect width={size} height={size} fill={`url(#${id})`} />
    </Svg>
  );
}

/** The 200 pt scene above the title: ripples, an orbiting dot, the breathing glass orb with the mark. */
export function OrbScene() {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const orbit = useSharedValue(0);
  const breath = useSharedValue(1);

  useEffect(() => {
    if (reducedMotion) return;
    orbit.set(withRepeat(withTiming(360, { duration: 11000, easing: Easing.linear }), -1, false));
    breath.set(
      withRepeat(withTiming(1.045, { duration: 2200, easing: theme.motion.easing.breath }), -1, true),
    );
    return () => {
      cancelAnimation(orbit);
      cancelAnimation(breath);
    };
    // Runs once at mount of this dedicated component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const orbitStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${orbit.value}deg` }] }));
  const breathStyle = useAnimatedStyle(() => ({ transform: [{ scale: breath.value }] }));

  return (
    <View style={{ width: 200, height: 200, alignItems: 'center', justifyContent: 'center' }}>
      {reducedMotion ? null : (
        <>
          <Ripple delay={0} />
          <Ripple delay={1200} />
          <Ripple delay={2400} />
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, orbitStyle]}>
            <View
              style={{
                position: 'absolute',
                top: 8,
                left: 96,
                width: 8,
                height: 8,
                borderRadius: theme.radius.pill,
                backgroundColor: theme.hero.on,
                opacity: 0.75,
              }}
            />
          </Animated.View>
        </>
      )}
      <Appear scale={0.9} duration={360}>
        <Animated.View
          style={[
            {
              width: 112,
              height: 112,
              borderRadius: theme.radius.pill,
              overflow: 'hidden',
              borderWidth: theme.borderWidth.medium,
              borderColor: theme.hero.orbBorder,
              boxShadow: theme.elevation.orbMark,
              alignItems: 'center',
              justifyContent: 'center',
            },
            breathStyle,
          ]}>
          <OrbFace size={112} />
          <SpiralMark size={76} color={theme.hero.on} draw />
        </Animated.View>
      </Appear>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Sample chat
// ---------------------------------------------------------------------------

export function TypingDots() {
  return (
    <View
      accessibilityLabel="Aurey sta scrivendo"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 5, height: 22 }}>
      <Dot delay={0} />
      <Dot delay={160} />
      <Dot delay={320} />
    </View>
  );
}

function Dot({ delay }: { delay: number }) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const phase = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;
    phase.set(
      withDelay(
        delay,
        withRepeat(withTiming(1, { duration: 1100, easing: theme.motion.easing.breath }), -1, false),
      ),
    );
    return () => cancelAnimation(phase);
    // Runs once at mount of this dedicated component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 0..80 % low, peak at 40 %: a triangle over the first 80 % of the cycle.
  const style = useAnimatedStyle(() => {
    const p = phase.value;
    const lift = p < 0.8 ? 1 - Math.abs(p - 0.4) / 0.4 : 0;
    return { opacity: 0.3 + 0.7 * lift, transform: [{ translateY: -3 * lift }] };
  });

  return (
    <Animated.View
      style={[
        { width: 7, height: 7, borderRadius: theme.radius.pill, backgroundColor: theme.colors.textSubtle },
        style,
      ]}
    />
  );
}

/** An answer revealed word by word: 380 ms per word, 34 ms apart, capped at 900 ms of delay. */
export function WordReveal({ text }: { text: string }) {
  const theme = useTheme();
  const words = text.split(' ');

  return (
    // One screen-reader stop with the whole sentence; the per-word Texts are only for the visual reveal.
    <View
      accessible
      accessibilityLabel={text}
      style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 4 }}>
      {words.map((word, index) => (
        <Appear key={`${index}-${word}`} y={5} duration={380} delay={Math.min(index * 34, 900)}>
          <Text
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ ...theme.typeV2.body, color: theme.colors.text }}>
            {word}
          </Text>
        </Appear>
      ))}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Press-and-hold orb
// ---------------------------------------------------------------------------

const RING_LENGTH = 211;

/**
 * The 62 pt orb with its 72 pt pressure ring. Holding fills the ring over the
 * theme's `hold` duration and then opens the menu; a short tap closes it.
 * The menu items are inert on purpose: /assistant and /assistant-style are
 * behind the onboarded guard, so they could not be reached from here.
 */
export function HoldOrb({ onMenuChange }: { onMenuChange: (open: boolean) => void }) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const ring = useSharedValue(0);
  const scale = useSharedValue(1);
  const fired = useRef(false);

  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: RING_LENGTH * (1 - ring.value) }));
  const scaleStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const settle = { duration: theme.motion.duration.press, easing: theme.motion.easing.press };

  return (
    <View style={{ width: 72, height: 72, alignItems: 'center', justifyContent: 'center' }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Aurey"
        accessibilityHint="Tieni premuto per le opzioni"
        // A long press is unreachable with a screen reader, so the same menu is an action.
        accessibilityActions={[{ name: 'longpress', label: 'Apri le opzioni' }]}
        onAccessibilityAction={() => onMenuChange(true)}
        delayLongPress={theme.motion.duration.hold}
        onPressIn={() => {
          fired.current = false;
          if (reducedMotion) {
            // No drawing under reduced motion: the ring jumps to full instead of staying empty.
            ring.set(1);
            return;
          }
          scale.set(withTiming(0.92, settle));
          ring.set(withTiming(1, { duration: theme.motion.duration.hold, easing: Easing.linear }));
        }}
        onLongPress={() => {
          fired.current = true;
          // The board releases the squeeze the moment the menu opens, not on finger-up.
          scale.set(withTiming(1, settle));
          ring.set(reducedMotion ? 0 : withTiming(0, { duration: 200, easing: theme.motion.easing.press }));
          onMenuChange(true);
        }}
        onPressOut={() => {
          scale.set(withTiming(1, settle));
          if (!fired.current) {
            ring.set(reducedMotion ? 0 : withTiming(0, { duration: 200, easing: theme.motion.easing.press }));
            onMenuChange(false);
          }
        }}>
        <Animated.View
          style={[
            {
              width: 62,
              height: 62,
              borderRadius: theme.radius.pill,
              overflow: 'hidden',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: theme.elevation.orbPanel,
            },
            scaleStyle,
          ]}>
          <GradientFill gradient={theme.hero.orb} />
          <SpiralMark size={34} color={theme.hero.on} />
        </Animated.View>
      </Pressable>
      <Svg
        width={72}
        height={72}
        viewBox="0 0 72 72"
        pointerEvents="none"
        style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <AnimatedCircle
          cx={36}
          cy={36}
          r={33.5}
          stroke={theme.colors.accent}
          strokeWidth={3}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={RING_LENGTH}
          animatedProps={ringProps}
        />
      </Svg>
    </View>
  );
}

export function MenuItem({ icon, label }: { icon: GlyphName; label: string }) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="menuitem"
      style={{
        minHeight: 52,
        paddingHorizontal: theme.spacing.md,
        borderRadius: theme.radius.md,
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.md,
      }}>
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: theme.radius.pill,
          backgroundColor: theme.colors.accentMuted,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Glyph name={icon} size={16} color={theme.colors.accent} strokeWidth={2} />
      </View>
      <Text style={{ ...theme.typeV2.body, fontFamily: theme.fontFamily.medium, color: theme.colors.text }}>
        {label}
      </Text>
    </View>
  );
}
