import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Appearance,
  StyleSheet,
  useColorScheme as useDeviceColorScheme,
  useWindowDimensions,
  type ColorSchemeName,
} from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Mask, Rect } from 'react-native-svg';

import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { Themes, type Theme, type ThemeName } from '@/constants/theme';
import { type ThemeMode, getThemeMode, saveThemeMode } from '@/services/theme.service';

/**
 * Central theme state for the whole app.
 *
 * `mode` is what the user chose (light / dark / system) and is what gets
 * persisted. The palette actually in effect is `mode` resolved against the
 * live device scheme when mode is "system". Every screen consumes it via
 * useTheme(), so a mode change re-renders everything that reads it, with no
 * restart required.
 *
 * The change doesn't happen on one frame, though. Every colour in the app is
 * a plain value in a JS object, not an animated one, so there is no way to
 * interpolate the whole palette — swapping it flips several hundred colours
 * at once and reads as a camera flash. Something has to cover the swap, and
 * here that is two sweeps out of the place you touched:
 *
 *   1. COVERING — a disc of the new paper grows from your finger until it
 *      fills the screen, wiping the old interface away from the point you
 *      pressed.
 *   2. REVEALING — the palette is swapped underneath, and a hole opens at
 *      that same point and widens, letting the new interface through from
 *      the inside out.
 *
 * So the change travels outwards from the switch at both ends instead of
 * appearing everywhere at once. That is as close as this can get to
 * recolouring only the part the disc has reached: doing it literally would
 * mean painting the old interface and the new one at the same time, and there
 * is one rendered tree — short of photographing the screen before the swap,
 * which needs a native module this app doesn't carry.
 *
 * The two phases are separate mounted components on purpose, each starting
 * its own animation when it mounts. The revealing layer therefore cannot
 * begin until React has committed the new palette, because that commit is
 * what mounts it. An earlier version ran the second half on a timer instead,
 * and the gap between the timer and the state update was exactly long enough
 * to show one frame of the raw light-to-dark swap.
 *
 * Both layers wear the incoming background, which matters for one thing in
 * particular: the status bar's glyphs are drawn by the OS on top of
 * everything and flip with the palette. Against the new paper they stay
 * legible the whole way through; against the old one they would spend the
 * reveal invisible.
 */

/** The user's choice plus the device's appearance → the palette that should be on screen. */
function resolve(mode: ThemeMode, deviceScheme: ColorSchemeName): ThemeName {
  if (mode !== 'system') return mode;
  return deviceScheme === 'dark' ? 'dark' : 'light';
}

const COVER_MS = 280;
const REVEAL_MS = 320;
/**
 * The curve both sweeps travel. Deliberately not an ease-out: the area a disc
 * covers grows with the square of its radius, so a radius that starts fast
 * swallows the screen in the first few frames and the move reads as the blink
 * it was meant to replace. A gentle start, a long middle, a soft arrival.
 */
const SWEEP_EASING = Easing.bezier(0.35, 0, 0.25, 1);

/** Where on screen the change was asked for, in window coordinates. */
export type ThemeChangeOrigin = { x: number; y: number };

type TransitionPhase = 'idle' | 'covering' | 'revealing';

type ThemeContextValue = {
  mode: ThemeMode;
  /**
   * `origin` is where the control that asked for the change sits. Given one,
   * the change sweeps from there; without one — the device changing its own
   * appearance — it sweeps from the middle of the screen.
   */
  setThemeMode: (mode: ThemeMode, origin?: ThemeChangeOrigin) => void;
  theme: Theme;
  phase: TransitionPhase;
  origin: ThemeChangeOrigin;
  /** The colour of both sweeps: the background of whichever palette is arriving. */
  transitionColor: string;
  /** Called by the covering layer once it has the screen covered. */
  onCovered: () => void;
  /** Called by the revealing layer once the new interface is fully through. */
  onRevealed: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const deviceScheme = useDeviceColorScheme();
  const reducedMotion = useReducedMotion();
  const window = useWindowDimensions();

  const [mode, setMode] = useState<ThemeMode>('system');
  // Where the theme is actually painted right now. It equals the target
  // everywhere except mid-transition.
  const [appliedName, setAppliedName] = useState<ThemeName>(resolve('system', deviceScheme));
  const [phase, setPhase] = useState<TransitionPhase>('idle');
  const [origin, setOrigin] = useState<ThemeChangeOrigin>({
    x: window.width / 2,
    y: window.height / 2,
  });
  /** The palette the sweep is on its way to, held from the tap until it lands. */
  const [incoming, setIncoming] = useState<ThemeName | null>(null);

  // Load the persisted choice once. Until then "system" is a safe default —
  // it matches what the OS is already showing, so there's no flash to fix.
  // `appliedName` is moved with it rather than left to the sweep below: at
  // launch there is nothing on screen yet to sweep away, and an animation on
  // startup would look like the app changing its mind.
  useEffect(() => {
    getThemeMode().then((saved) => {
      setMode(saved);
      setAppliedName(resolve(saved, deviceScheme));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Starts a sweep towards `next`. A plain function, called from the two
   * places a change can actually come from — the Impostazioni switch, and the
   * listener below — and never from inside a render or an effect body, so
   * there is one place that decides and nothing to keep in step.
   */
  const beginSweep = (next: ThemeName, from: ThemeChangeOrigin | null) => {
    if (next === appliedName || next === incoming) return;
    setOrigin(from ?? { x: window.width / 2, y: window.height / 2 });
    setIncoming(next);
    setPhase('covering');
  };

  const setThemeMode = (next: ThemeMode, from?: ThemeChangeOrigin) => {
    setMode(next);
    saveThemeMode(next);
    // With "Riduci movimento" the painted palette follows the target on its
    // own — see `paintedName` — so there is nothing to sweep.
    if (!reducedMotion) beginSweep(resolve(next, deviceScheme), from ?? null);
  };

  /**
   * The other source: the device changing its own appearance while the mode
   * is "system". Subscribed to rather than watched through a render, so the
   * sweep starts from the notification itself — which is what an effect is
   * for — instead of from a render reacting to a value that already changed.
   */
  useEffect(() => {
    const subscription = Appearance.addChangeListener(({ colorScheme }) => {
      if (mode !== 'system' || reducedMotion) return;
      beginSweep(colorScheme === 'dark' ? 'dark' : 'light', null);
    });
    return () => subscription.remove();
    // `beginSweep` is rebuilt every render; listing it would tear down and
    // resubscribe on each one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, reducedMotion, appliedName, incoming]);

  const target = resolve(mode, deviceScheme);
  /**
   * What is actually painted. With motion allowed it is `appliedName`, which
   * the sweep moves when it has the screen covered; with "Riduci movimento"
   * on there is no sweep to wait for, so it is the target outright.
   */
  const paintedName = reducedMotion ? target : appliedName;

  // The sweeps wear the background of whichever palette is arriving — see the
  // note at the top of the file for why it isn't the outgoing one.
  const transitionColor = Themes[incoming ?? paintedName].colors.background;

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      setThemeMode,
      theme: Themes[paintedName],
      phase,
      origin,
      transitionColor,
      // Both updates land in one commit, so the covering layer leaves and the
      // revealing layer arrives on the same frame the new palette does. There
      // is no frame in between for the raw swap to show in.
      onCovered: () => {
        if (incoming) setAppliedName(incoming);
        setPhase('revealing');
      },
      onRevealed: () => {
        setPhase('idle');
        setIncoming(null);
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, paintedName, phase, origin, transitionColor, incoming],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/**
 * Both sweeps, mounted once at the very top of the tree — above every screen
 * and above Aurey's bubble, so the whole app changes together. Neither takes
 * a touch, so a tap during the change still lands where it was aimed.
 */
export function ThemeTransitionOverlay() {
  const { phase, origin, transitionColor, onCovered, onRevealed } = useThemeContext();
  const window = useWindowDimensions();

  // How far either sweep has to travel to have dealt with the whole screen:
  // the distance from this origin to the farthest corner. Measured from the
  // origin rather than taken as the screen's diagonal, which would spend most
  // of the animation off-screen, where it reads as the disc arriving at once
  // and then nothing happening.
  const reach = Math.ceil(
    Math.max(
      Math.hypot(origin.x, origin.y),
      Math.hypot(window.width - origin.x, origin.y),
      Math.hypot(origin.x, window.height - origin.y),
      Math.hypot(window.width - origin.x, window.height - origin.y),
    ),
  );

  if (phase === 'covering') {
    return <CoveringDisc origin={origin} reach={reach} color={transitionColor} onDone={onCovered} />;
  }

  if (phase === 'revealing') {
    return (
      <RevealingHole
        origin={origin}
        reach={reach}
        color={transitionColor}
        width={window.width}
        height={window.height}
        onDone={onRevealed}
      />
    );
  }

  return null;
}

/** Phase one: the new paper spreads from the touch until nothing else is left. */
function CoveringDisc({
  origin,
  reach,
  color,
  onDone,
}: {
  origin: ThemeChangeOrigin;
  reach: number;
  color: string;
  onDone: () => void;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(1, { duration: COVER_MS, easing: SWEEP_EASING }, (finished) => {
      if (finished) runOnJS(onDone)();
    });
    // Runs once, when this layer mounts: mounting *is* the trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const style = useAnimatedStyle(() => ({
    // Never exactly zero: a scale of 0 collapses the view and some platforms
    // stop drawing it at all, which shows as the disc appearing out of
    // nothing on the second frame instead of growing from the first.
    transform: [{ scale: Math.max(progress.value, 0.0001) }],
  }));

  return (
    <Animated.View
      testID="theme-covering"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          position: 'absolute',
          left: origin.x - reach,
          top: origin.y - reach,
          width: reach * 2,
          height: reach * 2,
          borderRadius: reach,
          backgroundColor: color,
        },
        style,
      ]}
    />
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * Phase two: the palette has already been swapped underneath, and a hole in
 * the paper opens at the same point and widens until the new interface is
 * entirely through.
 *
 * A hole rather than a fading sheet: a fade brings the whole screen back at
 * once, from nowhere in particular, which is what made the first version of
 * this feel like a glitch. `svg` is already what every icon in the app is
 * drawn with, so nothing new is needed to run it.
 */
function RevealingHole({
  origin,
  reach,
  color,
  width,
  height,
  onDone,
}: {
  origin: ThemeChangeOrigin;
  reach: number;
  color: string;
  width: number;
  height: number;
  onDone: () => void;
}) {
  const radius = useSharedValue(0);

  useEffect(() => {
    radius.value = withTiming(reach, { duration: REVEAL_MS, easing: SWEEP_EASING }, (finished) => {
      if (finished) runOnJS(onDone)();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const circleProps = useAnimatedProps(() => ({ r: radius.value }));

  return (
    <Svg
      testID="theme-revealing"
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      width={width}
      height={height}>
      <Defs>
        {/* White keeps the paper, black cuts it away — so the circle is the
            hole, and it is the hole that grows. */}
        <Mask id="examly-theme-hole" maskUnits="userSpaceOnUse">
          <Rect x={0} y={0} width={width} height={height} fill="#ffffff" />
          <AnimatedCircle cx={origin.x} cy={origin.y} animatedProps={circleProps} fill="#000000" />
        </Mask>
      </Defs>
      <Rect x={0} y={0} width={width} height={height} fill={color} mask="url(#examly-theme-hole)" />
    </Svg>
  );
}

export function useThemeContext(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useThemeContext deve stare dentro ThemeProvider');
  return value;
}
