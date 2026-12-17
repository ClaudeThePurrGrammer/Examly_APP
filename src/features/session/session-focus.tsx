import { memo, useEffect, useId, type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Line, RadialGradient, Stop } from 'react-native-svg';

import { Breathe } from '@/components/ui/breathe';
import { AureyMark } from '@/components/ui/aurey-mark';
import { Button } from '@/components/ui/button';
import { FadeIn } from '@/components/ui/fade-in';
import { HeroScene } from '@/components/ui/hero';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';
import { formatDuration } from '@/utils/date';

export function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** Green scene shown while the session loads, so the screen never flashes light first. */
export function SessionLoading() {
  const theme = useTheme();
  return (
    <HeroScene style={{ alignItems: 'center', justifyContent: 'center', gap: theme.spacing.md }}>
      <ActivityIndicator color={theme.hero.on} />
      <Text style={{ ...theme.typeV2.body, color: theme.hero.onMuted }}>Preparo la sessione…</Text>
    </HeroScene>
  );
}

const RING = 300;
const CENTER = RING / 2;
const ARC_RADIUS = 118;
const ARC_LENGTH = 2 * Math.PI * ARC_RADIUS;
const TICKS = 60;

// Same families as the board: ticks fade over 400 ms, the arc glides 1000 ms linear
// so it moves continuously between the once-a-second clock updates.
const TICK_MS = 400;
const ARC_MS = 1000;
const TICK_EASING = Easing.bezier(0.23, 1, 0.32, 1);

const AnimatedLine = Animated.createAnimatedComponent(Line);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * One tick. `lit` is the number of ticks already passed (a smoothed count), so
 * this tick's own progress is how far that count has crossed its index.
 */
const Tick = memo(function Tick({
  index,
  lit,
  color,
}: {
  index: number;
  lit: SharedValue<number>;
  color: string;
}) {
  const angle = ((index * 6 - 90) * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const length = index % 5 === 0 ? 9 : 5;
  const rest = index % 5 === 0 ? 0.4 : 0.2;

  const animatedProps = useAnimatedProps(() => {
    const progress = Math.min(1, Math.max(0, lit.value - index));
    return { strokeOpacity: rest + (0.95 - rest) * progress };
  });

  return (
    <AnimatedLine
      x1={CENTER + 138 * cos}
      y1={CENTER + 138 * sin}
      x2={CENTER + (138 + length) * cos}
      y2={CENTER + (138 + length) * sin}
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      animatedProps={animatedProps}
    />
  );
});

/**
 * The 60-tick ring: one tick per minute of the dial, lit as the elapsed share
 * passes it, plus an arc that grows with it. The clock hands us a new `elapsed`
 * once a second; both are eased on the UI thread from that single value (no
 * per-frame React renders), derived rather than written from an effect.
 */
function TickRing({ elapsed }: { elapsed: number }) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const tickMs = reducedMotion ? 0 : TICK_MS;
  const arcMs = reducedMotion ? 0 : ARC_MS;

  // A tick is lit while i / TICKS < elapsed, i.e. ceil(elapsed * TICKS) ticks.
  const litTarget = Math.ceil(elapsed * TICKS - 1e-9);
  const lit = useDerivedValue(() => withTiming(litTarget, { duration: tickMs, easing: TICK_EASING }));
  const arc = useDerivedValue(() => withTiming(elapsed, { duration: arcMs, easing: Easing.linear }));

  const arcProps = useAnimatedProps(() => ({ strokeDashoffset: ARC_LENGTH * (1 - arc.value) }));

  return (
    <Svg width={RING} height={RING} style={{ position: 'absolute' }}>
      {Array.from({ length: TICKS }, (_, i) => (
        <Tick key={i} index={i} lit={lit} color={theme.hero.on} />
      ))}
      <Circle cx={CENTER} cy={CENTER} r={ARC_RADIUS} stroke={theme.hero.track} strokeWidth={9} fill="none" />
      <AnimatedCircle
        cx={CENTER}
        cy={CENTER}
        r={ARC_RADIUS}
        stroke={theme.hero.on}
        strokeWidth={9}
        strokeLinecap="round"
        fill="none"
        strokeDasharray={ARC_LENGTH}
        rotation={-90}
        origin={`${CENTER}, ${CENTER}`}
        animatedProps={arcProps}
      />
    </Svg>
  );
}

const COUNTDOWN_SIZE = 64;
// -0.04em, as in the board.
const COUNTDOWN_TRACKING = -0.04 * COUNTDOWN_SIZE;
// Width of the inner disc minus breathing room: the digits never touch the arc.
const INNER_WIDTH = 2 * 102 - 8;

const HALO = 340;

/**
 * The glow behind the dial. It breathes only while the timer runs; the parent
 * remounts it (via `key`) when that changes, so the loop starts and stops from
 * mount/unmount, the pattern the React Compiler accepts. Half-cycle 2100 ms for
 * the spec's 4200 ms full cycle.
 */
function BreathingHalo({ active }: { active: boolean }) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const gradientId = `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const progress = useSharedValue(0);

  useEffect(() => {
    if (!active || reducedMotion) return;
    progress.value = withRepeat(
      withTiming(1, { duration: 2100, easing: theme.motion.easing.breath }),
      -1,
      true,
    );
    return () => cancelAnimation(progress);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const style = useAnimatedStyle(() => ({
    opacity: 0.55 + progress.value * 0.45,
    transform: [{ scale: 0.97 + progress.value * 0.07 }],
  }));

  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: HALO, height: HALO }, style]}>
      <Svg width={HALO} height={HALO}>
        <Defs>
          <RadialGradient id={gradientId} cx="50%" cy="50%" r="50%">
            <Stop
              offset="0"
              stopColor={theme.hero.haloMint.color}
              stopOpacity={theme.hero.haloMint.opacity}
            />
            <Stop offset="0.7" stopColor={theme.hero.haloMint.color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={HALO / 2} cy={HALO / 2} r={HALO / 2} fill={`url(#${gradientId})`} />
      </Svg>
    </Animated.View>
  );
}

function GlassTile({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View
      style={{
        flex: 1,
        paddingVertical: 12,
        paddingHorizontal: 14,
        gap: 2,
        borderRadius: theme.radius.lg,
        backgroundColor: theme.hero.glassFill,
        borderWidth: theme.borderWidth.hairline,
        borderColor: theme.hero.glassBorder,
        boxShadow: theme.hero.glassHighlight,
      }}>
      <Text style={{ ...theme.typeV2.meta, color: theme.hero.onMuted }}>{label}</Text>
      <Text style={{ ...theme.typeV2.rowTitle, color: theme.hero.on }}>{value}</Text>
    </View>
  );
}

export type SessionFocusProps = {
  courseLabel: string;
  title: string;
  plannedMinutes: number;
  totalSeconds: number;
  remainingSeconds: number;
  running: boolean;
  /** Mastery 0-100 before this session. */
  masteryPercent: number;
  /** Aurey's panel is open: the dial gives way to a one-line header. */
  compact: boolean;
  onToggle: () => void;
  onComplete: () => void;
  onExit: () => void;
  /** Opens Aurey's panel from the small round button under the dial. */
  onAurey: () => void;
  /** Aurey's panel, rendered at the bottom edge (hidden until opened). */
  children: ReactNode;
};

export function SessionFocus({
  courseLabel,
  title,
  plannedMinutes,
  totalSeconds,
  remainingSeconds,
  running,
  masteryPercent,
  compact,
  onToggle,
  onComplete,
  onExit,
  onAurey,
  children,
}: SessionFocusProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const done = remainingSeconds === 0;
  const elapsed = totalSeconds > 0 ? 1 - remainingSeconds / totalSeconds : 0;
  const status = done ? 'Tempo scaduto' : running ? 'In corso' : 'In pausa';

  return (
    <HeroScene>
      {compact ? (
        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: theme.spacing.sm,
            paddingHorizontal: theme.spacing.xl,
            paddingTop: insets.top + theme.spacing.md,
          }}>
          <Icon name={running ? 'play' : 'pause'} size={14} color={theme.hero.on} />
          <Text numberOfLines={1} style={{ ...theme.typeV2.rowTitle, color: theme.hero.on, flex: 1 }}>
            {title}
          </Text>
          <Text style={{ ...theme.typeV2.rowTitle, color: theme.hero.onMuted }}>
            {formatClock(remainingSeconds)}
          </Text>
        </View>
      ) : (
        <FadeIn
          style={{
            flex: 1,
            paddingTop: insets.top + 9,
            paddingHorizontal: theme.spacing.xl,
            gap: theme.spacing.lg,
          }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
            <IconButton icon="close" label="Esci dalla sessione" tone="glass" onPress={onExit} />
            <View style={{ flex: 1, alignItems: 'center', paddingRight: 44 }}>
              <Text numberOfLines={1} style={{ ...theme.typeV2.eyebrow, color: theme.hero.onMuted }}>
                {courseLabel}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                <Breathe key={String(running && !done)} min={running && !done ? 0.35 : 1}>
                  <View
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: theme.radius.pill,
                      backgroundColor: theme.hero.on,
                      opacity: running && !done ? 1 : 0.45,
                    }}
                  />
                </Breathe>
                <Text style={{ ...theme.typeV2.meta, color: theme.hero.onMuted }}>{status}</Text>
              </View>
            </View>
          </View>

          <Text
            numberOfLines={2}
            style={{ ...theme.typeV2.sceneTitle, color: theme.hero.on, textAlign: 'center' }}>
            {title}
          </Text>

          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <View
              accessible
              accessibilityRole="timer"
              accessibilityLabel={`Tempo rimasto ${formatClock(remainingSeconds)}`}
              style={{ width: RING, height: RING, alignItems: 'center', justifyContent: 'center' }}>
              <BreathingHalo key={String(running && !done)} active={running && !done} />
              <TickRing elapsed={elapsed} />
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.6}
                // The dial is a fixed-size drawing: system font scaling would push the digits
                // past the arc, so it stays at the board's size.
                allowFontScaling={false}
                style={{
                  ...theme.typeV2.dialCountdown,
                  color: theme.hero.on,
                  opacity: running || done ? 1 : 0.7,
                  fontVariant: ['tabular-nums'],
                  textAlign: 'center',
                  // iOS trims the trailing letter-spacing from the text box, so the last digit
                  // draws past the box and gets clipped. Padding gives that overhang room.
                  paddingRight: Math.abs(COUNTDOWN_TRACKING) + 2,
                  maxWidth: INNER_WIDTH,
                }}>
                {formatClock(remainingSeconds)}
              </Text>
              <Text style={{ ...theme.typeV2.meta, color: theme.hero.onMuted }}>
                {done ? 'completa quando vuoi' : 'rimanenti'}
              </Text>
            </View>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Apri Aurey"
              accessibilityHint="Il timer va avanti mentre parli con Aurey"
              onPress={onAurey}
              hitSlop={8}
              style={{
                width: 48,
                height: 48,
                marginTop: theme.spacing.md,
                borderRadius: theme.radius.pill,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: theme.hero.glassFill,
                borderWidth: theme.borderWidth.hairline,
                borderColor: theme.hero.glassBorder,
                boxShadow: theme.hero.glassHighlight,
              }}>
              <AureyMark size={24} color={theme.hero.on} decorative />
            </PressableScale>
          </View>

          <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
            <GlassTile label="Trascorso" value={formatClock(totalSeconds - remainingSeconds)} />
            <GlassTile label="Piano" value={formatDuration(plannedMinutes)} />
            <GlassTile label="Padronanza" value={`${masteryPercent}%`} />
          </View>

          {/* Aurey no longer docks a tab at the bottom, so the buttons keep clear of the home bar. */}
          <View
            style={{
              flexDirection: 'row',
              gap: theme.spacing.md,
              paddingBottom: theme.spacing.md + insets.bottom,
            }}>
            <View style={{ flex: 1 }}>
              <Button
                variant="onHeroGhost"
                label={running ? 'Pausa' : 'Riprendi'}
                icon={running ? 'pause' : 'play'}
                onPress={onToggle}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button variant="onHero" label="Completa" icon="check" onPress={onComplete} />
            </View>
          </View>
        </FadeIn>
      )}
      {children}
    </HeroScene>
  );
}
