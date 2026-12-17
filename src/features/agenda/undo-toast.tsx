import { Pressable } from 'react-native';
import Animated, { Easing, useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

/** The board slides it 130% of its 52 pt height; a fixed offset avoids measuring. */
const HIDDEN_OFFSET = 68;

export type UndoToastProps = {
  label: string;
  visible: boolean;
  onUndo: () => void;
  /** Distance from the screen bottom. */
  bottom: number;
};

/**
 * The board's `toast`: ink pill, "Annulla" in mint, 380 ms slide on the drawer
 * curve with a 200 ms fade. It stays mounted and is driven by `visible`, so it
 * can leave without Reanimated's `exiting` (CLAUDE.md) and keeps its words
 * while it fades out.
 */
export function UndoToast({ label, visible, onUndo, bottom }: UndoToastProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const slide = theme.motion.easing.drawer;
  const reduced = theme.motion.duration.reduced;

  const style = useAnimatedStyle(() => ({
    opacity: withTiming(visible ? 1 : 0, {
      duration: reducedMotion ? reduced : 200,
      easing: Easing.out(Easing.ease),
    }),
    transform: [
      {
        translateY: reducedMotion
          ? 0
          : withTiming(visible ? 0 : HIDDEN_OFFSET, { duration: 380, easing: slide }),
      },
    ],
  }));

  return (
    <Animated.View
      pointerEvents={visible ? 'auto' : 'none'}
      accessibilityLiveRegion="polite"
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      style={[
        {
          position: 'absolute',
          left: theme.spacing.xl,
          right: theme.spacing.xl,
          bottom,
          minHeight: 52,
          paddingLeft: 18,
          paddingRight: theme.spacing.sm,
          borderRadius: theme.radius.md,
          backgroundColor: theme.colors.text,
          boxShadow: theme.elevation.menu,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: theme.spacing.md,
        },
        style,
      ]}>
      <Text
        style={{
          ...theme.typeV2.bodySmall,
          fontFamily: theme.fontFamily.medium,
          color: theme.colors.background,
          flexShrink: 1,
        }}>
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Annulla ultima azione"
        onPress={onUndo}
        style={({ pressed }) => ({
          paddingVertical: theme.spacing.md,
          paddingHorizontal: theme.spacing.md,
          opacity: pressed ? 0.6 : 1,
        })}>
        <Text
          style={{
            ...theme.typeV2.bodySmall,
            fontFamily: theme.fontFamily.semibold,
            // No mint token exists; the halo's mint is the nearest, and is
            // swapped on dark where the toast's ink turns light.
            color: theme.isDark ? theme.colors.accentFill : theme.hero.haloMintSoft.color,
          }}>
          Annulla
        </Text>
      </Pressable>
    </Animated.View>
  );
}
