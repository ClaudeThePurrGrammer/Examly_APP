import { useEffect } from 'react';
import type { ViewProps } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Motion } from '@/constants/theme';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';

/** Delay of the nth element of the sheet's cascade: 110, 150, 190, ... ms. */
export function quickRevealDelay(index: number): number {
  return Motion.duration.revealBase + index * Motion.duration.stagger;
}

export type QuickRevealProps = ViewProps & {
  delay?: number;
  drift?: number;
  /** Changing it replays the entrance without remounting the children (a draft in a TextInput survives). */
  replayKey?: number;
};

/**
 * The sheet's cascade entrance. It does what `FadeIn` does, but starts on
 * mount instead of on screen focus: Aurey's sheet lives in the root layout,
 * outside every navigator screen, so `useFocusEffect` has nothing to focus.
 * Siblings only, never nested (CLAUDE.md: the drifts would add up).
 */
export function QuickReveal({ delay = 0, drift = 8, replayKey, style, children, ...rest }: QuickRevealProps) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(0);
    progress.set(
      reducedMotion
        ? withTiming(1, { duration: Motion.duration.reduced, easing: Easing.linear })
        : withDelay(delay, withTiming(1, { duration: Motion.duration.reveal, easing: Motion.easing.out })),
    );
    return () => cancelAnimation(progress);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replayKey]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: reducedMotion ? 0 : (1 - progress.get()) * drift }],
  }));

  return (
    <Animated.View style={[style, animatedStyle]} {...rest}>
      {children}
    </Animated.View>
  );
}

export type QuickLeaveProps = ViewProps & {
  leaving: boolean;
  /** Called once the exit has finished, so the owner can unmount the block. */
  onLeft: () => void;
};

/**
 * The empty block going away when the first message is sent: 140 ms fade and
 * a 6 pt lift, while the block stays out of the layout flow (it is an overlay,
 * so the conversation underneath never jumps). Replaces `exiting`, which
 * CLAUDE.md bans.
 */
export function QuickLeave({ leaving, onLeft, style, children, ...rest }: QuickLeaveProps) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(1);

  useEffect(() => {
    if (!leaving) return;
    progress.set(
      withTiming(
        0,
        reducedMotion
          ? { duration: Motion.duration.reduced, easing: Easing.linear }
          : { duration: Motion.duration.leave, easing: Motion.easing.press },
        (finished) => {
          if (finished) scheduleOnRN(onLeft);
        },
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: reducedMotion ? 0 : (progress.get() - 1) * 6 }],
  }));

  return (
    <Animated.View pointerEvents={leaving ? 'none' : 'auto'} style={[style, animatedStyle]} {...rest}>
      {children}
    </Animated.View>
  );
}
