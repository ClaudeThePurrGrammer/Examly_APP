import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Appearance,
  StyleSheet,
  View,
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
import { ThemeSweep, captureThemeSnapshot, type ThemeSnapshot } from '@/features/theme/theme-snapshot';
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
 * at once and reads as a camera flash. So the change is staged as ONE sweep
 * out of the place you touched, in a single phase:
 *
 *   - A circle is born at the touch and widens. INSIDE it you already see the
 *     live interface in the new theme; OUTSIDE it the old theme is still
 *     there. It is the same effect as the landing page (View Transitions plus
 *     a `clip-path` circle).
 *
 * How, with one rendered tree: just before the swap the root view is
 * photographed (Skia `makeImageFromView`), so the OLD interface exists as a
 * picture. Then, in the same React commit, the overlay holding that picture
 * is mounted AND the new palette is applied. The tree underneath turns into
 * the new theme, the picture sits on top of it showing the old one, and the
 * circle punches a hole in the picture that grows. Since both changes land in
 * one commit there is no frame where the raw swap shows — and nothing is on a
 * timer: the animation starts when the overlay has been laid out.
 *
 * FALLBACK. If the snapshot is unavailable (web, or the platform returned
 * nothing), the previous two-phase effect runs instead — a disc of the new
 * paper covers the screen, the palette is swapped underneath, then a hole
 * opens (`CoveringDisc` / `RevealingHole` below). Same signature, no
 * regression.
 *
 * WHAT THE PHOTOGRAPH DOESN'T HOLD, and what happens:
 *   - The status bar's glyphs are drawn by the OS above everything and follow
 *     the palette at once, while the old theme is still behind them at the
 *     top. They are held on the old style and released when the circle has
 *     reached the top edge (radius >= distance from the touch to y = 0). The
 *     glyphs far to the left or right of the touch can therefore sit on the
 *     other theme's paper for a moment before the circle gets there.
 *   - A native Modal or form sheet that is open lives in its own layer above
 *     the app, so it is not in the picture: its content re-renders with the
 *     new palette immediately and does not take part in the sweep. The
 *     interface behind it does.
 *   - The keyboard is not in the picture either; it keeps its own look.
 *
 * REQUESTS DURING A SWEEP. While one change is in flight (photograph taken,
 * circle running), a further request is not started on top of it: only the
 * LAST one is remembered and starts, with its own photograph, when the
 * running one has been released. So a double tap can't leave a half-built
 * overlay or an image that is never freed. Every picture is `dispose()`d when
 * its sweep ends, and again on unmount if the provider goes away mid-way.
 */

/** The user's choice plus the device's appearance → the palette that should be on screen. */
function resolve(mode: ThemeMode, deviceScheme: ColorSchemeName): ThemeName {
  if (mode !== 'system') return mode;
  return deviceScheme === 'dark' ? 'dark' : 'light';
}

/* Fallback (two-phase) timings. The snapshot sweep has its own in `theme-snapshot.native.tsx`. */
const COVER_MS = 280;
const REVEAL_MS = 320;
/**
 * The curve the fallback sweeps travel. Deliberately not an ease-out: the area
 * a disc covers grows with the square of its radius, so a radius that starts
 * fast swallows the screen in the first few frames and the move reads as the
 * blink it was meant to replace. A gentle start, a long middle, a soft arrival.
 */
const SWEEP_EASING = Easing.bezier(0.35, 0, 0.25, 1);

/** Where on screen the change was asked for, in window coordinates. */
export type ThemeChangeOrigin = { x: number; y: number };

/** `sweeping` is the snapshot effect; `covering` / `revealing` are the fallback. */
type TransitionPhase = 'idle' | 'sweeping' | 'covering' | 'revealing';

type PendingChange = { next: ThemeName; from: ThemeChangeOrigin | null };

type ThemeContextValue = {
  mode: ThemeMode;
  /**
   * `origin` is where the control that asked for the change sits. Given one,
   * the change sweeps from there; without one — the device changing its own
   * appearance — it sweeps from the middle of the screen.
   */
  setThemeMode: (mode: ThemeMode, origin?: ThemeChangeOrigin) => void;
  theme: Theme;
  /** Whether the status bar should draw light glyphs: held back during a sweep, see above. */
  statusBarOnDark: boolean;
  phase: TransitionPhase;
  origin: ThemeChangeOrigin;
  /** The picture of the old interface, only while `phase === 'sweeping'`. */
  snapshot: ThemeSnapshot | null;
  /** Called by the sweep once its circle has reached the top edge of the screen. */
  onStatusReached: () => void;
  /** Called by the sweep once the circle has covered the whole screen. */
  onSweepDone: () => void;
  /** Fallback: the colour of both sweeps, the background of the palette arriving. */
  transitionColor: string;
  /** Fallback: called by the covering layer once it has the screen covered. */
  onCovered: () => void;
  /** Fallback: called by the revealing layer once the new interface is fully through. */
  onRevealed: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const deviceScheme = useDeviceColorScheme();
  const reducedMotion = useReducedMotion();
  const window = useWindowDimensions();

  // The view that gets photographed: everything the app draws, and nothing
  // that is drawn by the OS or by a native Modal.
  const rootRef = useRef<View>(null);

  const [mode, setMode] = useState<ThemeMode>('system');
  // Where the theme is actually painted right now. It equals the target
  // everywhere except mid-transition.
  const [appliedName, setAppliedName] = useState<ThemeName>(() => resolve('system', deviceScheme));
  const [phase, setPhase] = useState<TransitionPhase>('idle');
  const [origin, setOrigin] = useState<ThemeChangeOrigin>({
    x: window.width / 2,
    y: window.height / 2,
  });
  const [snapshot, setSnapshot] = useState<ThemeSnapshot | null>(null);
  /** While a sweep runs: the palette whose status-bar style is kept until the circle reaches the top. */
  const [statusHold, setStatusHold] = useState<ThemeName | null>(null);
  /** Fallback only: the palette the sweep is on its way to. */
  const [incoming, setIncoming] = useState<ThemeName | null>(null);

  // Refs, because the photograph is asynchronous: by the time it resolves the
  // closures of the render that asked for it are stale, and these are the
  // single source of truth for "what is painted" and "is a change in flight".
  const appliedRef = useRef<ThemeName>(appliedName);
  const busyRef = useRef(false);
  const pendingRef = useRef<PendingChange | null>(null);
  const snapshotRef = useRef<ThemeSnapshot | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      // The provider is going away mid-sweep: free the picture.
      snapshotRef.current?.dispose();
      snapshotRef.current = null;
    };
  }, []);

  const applyName = (name: ThemeName) => {
    appliedRef.current = name;
    setAppliedName(name);
  };

  // Load the persisted choice once. Until then "system" is a safe default —
  // it matches what the OS is already showing, so there's no flash to fix.
  // `appliedName` is moved with it rather than left to the sweep below: at
  // launch there is nothing on screen yet to sweep away, and an animation on
  // startup would look like the app changing its mind.
  useEffect(() => {
    getThemeMode().then((saved) => {
      setMode(saved);
      applyName(resolve(saved, deviceScheme));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Frees the "a change is in flight" lock and, if another request came in
   * meanwhile, starts the latest one. Deferred a frame so the layer that just
   * finished is already unmounted and can't end up in the next photograph.
   */
  const releaseBusy = () => {
    busyRef.current = false;
    const pending = pendingRef.current;
    pendingRef.current = null;
    if (pending && pending.next !== appliedRef.current) {
      requestAnimationFrame(() => beginSweep(pending.next, pending.from));
    }
  };

  /** The one place a change is decided. Called from handlers only, never from a render or an effect body. */
  const beginSweep = (next: ThemeName, from: ThemeChangeOrigin | null) => {
    if (busyRef.current) {
      // Keep only the newest: the ones in between are already obsolete.
      pendingRef.current = { next, from };
      return;
    }
    if (next === appliedRef.current) return;
    busyRef.current = true;
    void runSweep(next, from ?? { x: window.width / 2, y: window.height / 2 });
  };

  const runSweep = async (next: ThemeName, at: ThemeChangeOrigin) => {
    const image = await captureThemeSnapshot(rootRef);

    if (!mountedRef.current) {
      image?.dispose();
      busyRef.current = false;
      return;
    }

    if (image === null) {
      // No photograph available: the previous two-phase effect, unchanged.
      setOrigin(at);
      setIncoming(next);
      setPhase('covering');
      return;
    }

    const previous = appliedRef.current;
    snapshotRef.current = image;
    appliedRef.current = next;
    // One commit: the overlay with the old picture mounts in the same render
    // that applies the new palette, so the raw swap is never on screen.
    setOrigin(at);
    setSnapshot(image);
    setAppliedName(next);
    setStatusHold(previous);
    setPhase('sweeping');
  };

  const setThemeMode = (next: ThemeMode, from?: ThemeChangeOrigin) => {
    setMode(next);
    saveThemeMode(next);
    const name = resolve(next, deviceScheme);
    // With "Riduci movimento" there is nothing to sweep: swap at once.
    if (reducedMotion) applyName(name);
    else beginSweep(name, from ?? null);
  };

  /**
   * The other source: the device changing its own appearance while the mode
   * is "system". Subscribed to rather than watched through a render, so the
   * sweep starts from the notification itself — which is what an effect is
   * for — instead of from a render reacting to a value that already changed.
   */
  useEffect(() => {
    const subscription = Appearance.addChangeListener(({ colorScheme }) => {
      if (mode !== 'system') return;
      const name: ThemeName = colorScheme === 'dark' ? 'dark' : 'light';
      if (reducedMotion) applyName(name);
      else beginSweep(name, null);
    });
    return () => subscription.remove();
    // `beginSweep` is rebuilt every render and reads only refs; listing it
    // would tear down and resubscribe on each one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, reducedMotion]);

  const target = resolve(mode, deviceScheme);
  /**
   * What is actually painted. With motion allowed it is `appliedName`, which
   * the sweep moves; with "Riduci movimento" on there is no sweep to wait
   * for, so it is the target outright.
   */
  const paintedName = reducedMotion ? target : appliedName;

  // Fallback sweeps wear the background of whichever palette is arriving —
  // see the note at the top of the file for why it isn't the outgoing one.
  const transitionColor = Themes[incoming ?? paintedName].colors.background;

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      setThemeMode,
      theme: Themes[paintedName],
      statusBarOnDark: (statusHold ?? paintedName) === 'dark',
      phase,
      origin,
      snapshot,
      onStatusReached: () => setStatusHold(null),
      onSweepDone: () => {
        // The picture is spent: free it, then let the next request in.
        const image = snapshotRef.current;
        snapshotRef.current = null;
        image?.dispose();
        setSnapshot(null);
        setStatusHold(null);
        setPhase('idle');
        releaseBusy();
      },
      transitionColor,
      // Both updates land in one commit, so the covering layer leaves and the
      // revealing layer arrives on the same frame the new palette does. There
      // is no frame in between for the raw swap to show in.
      onCovered: () => {
        if (incoming) applyName(incoming);
        setPhase('revealing');
      },
      onRevealed: () => {
        setPhase('idle');
        setIncoming(null);
        releaseBusy();
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, paintedName, statusHold, phase, origin, snapshot, transitionColor, incoming],
  );

  return (
    <ThemeContext.Provider value={value}>
      {/* `collapsable={false}`: Android would otherwise flatten this view away
          and there would be nothing to photograph. The background makes the
          picture opaque even where a screen draws nothing of its own. */}
      <View
        ref={rootRef}
        collapsable={false}
        style={{ flex: 1, backgroundColor: value.theme.colors.background }}>
        {children}
      </View>
    </ThemeContext.Provider>
  );
}

/**
 * The sweep, mounted once at the very top of the tree — above every screen
 * and above Aurey's bubble, so the whole app changes together. It takes no
 * touch, so a tap during the change still lands where it was aimed.
 */
export function ThemeTransitionOverlay() {
  const { phase, snapshot, origin, transitionColor, onCovered, onRevealed, onStatusReached, onSweepDone } =
    useThemeContext();
  const window = useWindowDimensions();

  // How far the circle has to travel to have dealt with the whole screen:
  // the distance from this origin to the farthest corner. Measured from the
  // origin rather than taken as the screen's diagonal, which would spend most
  // of the animation off-screen, where it reads as the circle arriving at
  // once and then nothing happening.
  const reach = Math.ceil(
    Math.max(
      Math.hypot(origin.x, origin.y),
      Math.hypot(window.width - origin.x, origin.y),
      Math.hypot(origin.x, window.height - origin.y),
      Math.hypot(window.width - origin.x, window.height - origin.y),
    ),
  );

  if (phase === 'sweeping' && snapshot) {
    return (
      <ThemeSweep
        snapshot={snapshot}
        origin={origin}
        reach={reach}
        width={window.width}
        height={window.height}
        // The circle touches the top edge when its radius equals the distance
        // from the touch to y = 0. At least 1, so a touch on the very edge
        // still releases the status bar through the same path.
        statusRadius={Math.max(origin.y, 1)}
        onStatusReached={onStatusReached}
        onDone={onSweepDone}
      />
    );
  }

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

/** Fallback, phase one: the new paper spreads from the touch until nothing else is left. */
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
 * Fallback, phase two: the palette has already been swapped underneath, and a
 * hole in the paper opens at the same point and widens until the new
 * interface is entirely through.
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
