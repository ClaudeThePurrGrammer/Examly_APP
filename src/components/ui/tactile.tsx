import type { ReactNode } from 'react';
import {
  Pressable,
  View,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { hapticFor, type HapticEvent } from '@/components/ui/haptics';
import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import type { Theme } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * The tactile layer: controls with a solid ledge under their face, which sink
 * onto the ledge while a finger is down. It is what the lesson-style flows and the
 * study path are built from (tokens: `theme.tactile`).
 *
 * `primary` is the one filled call to action of a screen, `idle` a path node or a
 * control that cannot be used yet, `started` a node the student has begun, `tile` a
 * choice card with a border, `selected` the same card once chosen, `onFill` a white
 * button on a green surface.
 */
export type TactileTone = 'primary' | 'idle' | 'started' | 'tile' | 'selected' | 'onFill';

export type TactileColors = {
  face: string;
  /** The ledge under the face; also the face's border for the bordered tones. */
  edge: string;
  /** Icon and label color on the face. */
  ink: string;
  bordered: boolean;
};

export function tactileColors(theme: Theme, tone: TactileTone): TactileColors {
  const { colors, tactile } = theme;
  switch (tone) {
    case 'primary':
      return { face: colors.accentFill, edge: tactile.fillEdge, ink: colors.onAccentFill, bordered: false };
    case 'started':
      return { face: tactile.startedFace, edge: tactile.startedEdge, ink: colors.accent, bordered: false };
    case 'tile':
      return { face: colors.card, edge: tactile.tileEdge, ink: colors.text, bordered: true };
    case 'selected':
      return { face: tactile.selectedFace, edge: tactile.selectedEdge, ink: colors.accent, bordered: true };
    case 'onFill':
      return { face: theme.hero.button, edge: tactile.onFillEdge, ink: theme.hero.onButton, bordered: false };
    default:
      return { face: tactile.idleFace, edge: tactile.idleEdge, ink: colors.textSubtle, bordered: false };
  }
}

export type TactilePressableProps = Omit<PressableProps, 'style' | 'children'> & {
  tone?: TactileTone;
  /** Height of the ledge, and how far the face sinks. 4 for buttons and tiles, 6 for path nodes. */
  depth?: number;
  /** Corner radius of face and ledge; defaults to `theme.radius.md`. A node passes half its size. */
  radius?: number;
  /** Fired on a successful press. Default `none`: most taps here are navigation. */
  haptic?: HapticEvent | 'none';
  /** The outer box (width, alignSelf, margins). It includes the ledge's height. */
  style?: StyleProp<ViewStyle>;
  /** The face (size, padding, flexDirection, alignItems). */
  faceStyle?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

/**
 * A pressable with a ledge. The face goes down by `depth` in 100 ms on press-in and
 * back in 160 ms on release, on the app's `press` curve, so it answers the finger the
 * moment it lands (Apple: respond on touch-down) and can be released mid-way.
 * Under "Riduci movimento" the face does not move; the whole control dims instead,
 * the same fallback `PressableScale` uses.
 *
 * Only `transform` is animated. The ledge is a static sibling, so nothing re-lays out.
 */
export function TactilePressable({
  tone = 'idle',
  depth = 4,
  radius,
  haptic = 'none',
  disabled,
  style,
  faceStyle,
  children,
  onPressIn,
  onPressOut,
  onPress,
  ...rest
}: TactilePressableProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const sink = useSharedValue(0);
  // A disabled control reads as the idle one: same shape, no colour to promise an action.
  const colors = tactileColors(theme, disabled ? 'idle' : tone);
  const cornerRadius = radius ?? theme.radius.md;

  const faceMotion = useAnimatedStyle(() => ({ transform: [{ translateY: sink.value }] }));

  const handlePressIn = (event: GestureResponderEvent) => {
    if (!reducedMotion) {
      sink.set(
        withTiming(depth, { duration: theme.motion.duration.pressIn, easing: theme.motion.easing.press }),
      );
    }
    onPressIn?.(event);
  };

  const handlePressOut = (event: GestureResponderEvent) => {
    sink.set(withTiming(0, { duration: theme.motion.duration.press, easing: theme.motion.easing.press }));
    onPressOut?.(event);
  };

  const handlePress = (event: GestureResponderEvent) => {
    if (haptic !== 'none') void hapticFor(haptic);
    onPress?.(event);
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={handlePress}
      style={({ pressed }) => [{ paddingBottom: depth, opacity: reducedMotion && pressed ? 0.85 : 1 }, style]}
      {...rest}>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: depth,
          left: 0,
          right: 0,
          bottom: 0,
          borderRadius: cornerRadius,
          backgroundColor: colors.edge,
        }}
      />
      <Animated.View
        style={[
          {
            borderRadius: cornerRadius,
            backgroundColor: colors.face,
            borderWidth: colors.bordered ? theme.borderWidth.thick : 0,
            borderColor: colors.edge,
          },
          faceStyle,
          faceMotion,
        ]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

export type TactileButtonProps = Omit<TactilePressableProps, 'children' | 'faceStyle'> & {
  label: string;
  icon?: IconName;
  /** Replaces `icon`, e.g. `AureyMark`, which is never drawn as an icon from the set. */
  leading?: ReactNode;
  size?: 'regular' | 'large';
};

/**
 * The lesson-style call to action: a full-width tactile bar with an uppercase label.
 * One per screen is `primary`; the others are `tile`. Screen readers get the label as
 * written, the capitals are only a text transform.
 */
export function TactileButton({
  label,
  icon,
  leading,
  size = 'large',
  tone = 'primary',
  disabled,
  style,
  ...rest
}: TactileButtonProps) {
  const theme = useTheme();
  const colors = tactileColors(theme, disabled ? 'idle' : tone);

  return (
    <TactilePressable
      accessibilityLabel={label}
      tone={tone}
      disabled={disabled}
      style={[{ alignSelf: 'stretch' }, style]}
      faceStyle={{
        minHeight: size === 'large' ? 52 : 44,
        paddingHorizontal: theme.spacing.lg,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.spacing.sm,
      }}
      {...rest}>
      {leading ?? (icon ? <Icon name={icon} size={20} color={colors.ink} strokeWidth={2} /> : null)}
      <Text
        numberOfLines={1}
        style={{
          fontFamily: theme.fontFamily.bold,
          fontSize: 15,
          lineHeight: 20,
          letterSpacing: 0.9,
          textTransform: 'uppercase',
          color: colors.ink,
          flexShrink: 1,
        }}>
        {label}
      </Text>
    </TactilePressable>
  );
}
