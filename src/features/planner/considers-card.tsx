import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Card } from '@/components/ui/card';
import { FadeIn } from '@/components/ui/fade-in';
import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

export const CONSIDERS: { icon: IconName; label: string }[] = [
  { icon: 'exam', label: 'Esami in arrivo' },
  { icon: 'topic', label: 'Argomenti rimasti' },
  { icon: 'progress', label: 'Livello di preparazione' },
  { icon: 'clock', label: 'Tempo disponibile' },
  { icon: 'calendar', label: 'Scadenze' },
  { icon: 'plan', label: 'Sessioni incomplete' },
];

/** The board lights one row every 240 ms while the plan is generated. */
export const STEP_MS = 240;
/** Resting value: every row is "checked". Idle (nothing generating) is -1. */
export const STEP_DONE = CONSIDERS.length;
export const STEP_IDLE = -1;

/**
 * Builds the stepping animation for the generation: the value jumps to 0, 1, ... 5
 * (one jump per STEP_MS) and then waits on the last row until the caller sets
 * STEP_DONE. Discrete jumps, not a ramp, so each row's own transition starts
 * exactly once instead of being restarted every frame.
 */
export function startStepping(step: SharedValue<number>) {
  const jumps = [];
  for (let i = 1; i < CONSIDERS.length; i += 1) {
    jumps.push(withDelay(STEP_MS, withTiming(i, { duration: 0 })));
  }
  step.value = withSequence(withTiming(0, { duration: 0 }), ...jumps);
}

const EASE = Easing.bezier(0.23, 1, 0.32, 1);
const TRANSITION_MS = 220;

function ConsiderRow({
  icon,
  label,
  index,
  step,
  reducedMotion,
}: {
  icon: IconName;
  label: string;
  index: number;
  step: SharedValue<number>;
  reducedMotion: boolean;
}) {
  const theme = useTheme();
  const duration = reducedMotion ? 0 : TRANSITION_MS;

  // Each derived value changes target only when `step` jumps, so the timing
  // restarts once per jump and never per frame.
  const done = useDerivedValue(() => withTiming(step.value > index ? 1 : 0, { duration, easing: EASE }));
  // Rows still waiting during a run are dimmed (the board's 0.45).
  const rowOpacity = useDerivedValue(() =>
    withTiming(step.value >= 0 && step.value < index ? 0.45 : 1, { duration, easing: EASE }),
  );

  const rowStyle = useAnimatedStyle(() => ({ opacity: rowOpacity.value }));
  const fillStyle = useAnimatedStyle(() => ({ opacity: done.value }));
  const checkStyle = useAnimatedStyle(() => ({
    opacity: done.value,
    transform: [{ scale: 0.7 + done.value * 0.3 }],
  }));

  return (
    <Animated.View style={[{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }, rowStyle]}>
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: theme.radius.dateBox,
          backgroundColor: theme.colors.accentMuted,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Icon name={icon} size={17} color={theme.colors.accent} />
        {/* Solid accent disc fades in over the mint one; the white icon rides on it. */}
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              borderRadius: theme.radius.dateBox,
              backgroundColor: theme.colors.accent,
              alignItems: 'center',
              justifyContent: 'center',
            },
            fillStyle,
          ]}>
          <Icon name={icon} size={17} color={theme.colors.onAccent} />
        </Animated.View>
      </View>
      <Text variant="bodyMedium" style={{ flex: 1 }}>
        {label}
      </Text>
      <Animated.View style={checkStyle}>
        <Icon name="check" size={16} color={theme.colors.accent} />
      </Animated.View>
    </Animated.View>
  );
}

/** "Cosa considera Examly": six rows that light up in turn while a plan is being built. */
export function ConsidersCard({ step }: { step: SharedValue<number> }) {
  const reducedMotion = useReducedMotion();
  return (
    <Card style={{ gap: 14 }}>
      {CONSIDERS.map((item, index) => (
        <ConsiderRow
          key={item.label}
          icon={item.icon}
          label={item.label}
          index={index}
          step={step}
          reducedMotion={reducedMotion}
        />
      ))}
    </Card>
  );
}

/**
 * The "Sto guardando..." line. It is mounted only while generating, so the
 * rotation starts on mount and stops on unmount (the React Compiler pattern).
 */
export function GeneratingRow() {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const turn = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;
    turn.value = withRepeat(withTiming(360, { duration: 900, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(turn);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const spinStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));

  return (
    <FadeIn
      duration={240}
      drift={6}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 }}>
      <Animated.View style={spinStyle}>
        <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 3a9 9 0 1 0 9 9"
            stroke={theme.colors.accent}
            strokeWidth={2.4}
            strokeLinecap="round"
            opacity={0.9}
          />
        </Svg>
      </Animated.View>
      <Text variant="caption" tone="muted" style={{ flex: 1 }}>
        Sto guardando esami, argomenti e tempo a disposizione…
      </Text>
    </FadeIn>
  );
}
