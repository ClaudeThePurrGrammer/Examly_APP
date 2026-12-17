import { useContext, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
// From `expo-router/tabs`, not `@react-navigation/bottom-tabs`: expo-router
// vendors its own copy of the navigator, and the two packages' height
// contexts are different objects. Screens read the height with
// `useBottomTabBarHeight` from expo-router, so the bar has to report it into
// expo-router's context or every screen silently keeps the stock padding.
import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from 'expo-router/tabs';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { hapticFor } from '@/components/ui/haptics';
import { Icon, type IconName } from '@/components/ui/icon';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { AureyMetrics } from '@/constants/theme';
import { AureyOrb } from '@/features/aurey/aurey-orb';
import { useTheme } from '@/hooks/use-theme';

/**
 * v2 numbers (AUREY-QUICK §1): a 62 pt capsule 24 pt from the left edge,
 * then 12 pt of air, then Aurey's 48 pt orb 24 pt from the right edge,
 * centred on the capsule's midline. On a 390 pt screen the capsule is 282 pt.
 */
const BAR_HEIGHT = 62;
const SIDE_MARGIN = 24;
const ORB_SIZE = AureyMetrics.orb;
const ORB_GAP = AureyMetrics.orbGap;
const PILL_HEIGHT = 48;
const PILL_INSET = 6;
/** Air between the capsule and the screen edge when the device has no home indicator. */
const MIN_BOTTOM_GAP = 12;
/** The page-coloured strip reaches this far above the capsule (board: 96 = 22 + 62 + 12). */
const STRIP_OVERHANG = 12;

const TAB_ICONS: Record<string, IconName> = {
  index: 'tab-home',
  calendario: 'tab-calendar',
  esami: 'tab-exams',
  progressi: 'tab-progress',
};

/**
 * Custom bottom bar for the four tabs: icons only, a pill that slides
 * between slots, and Aurey's orb beside it.
 *
 * Height is reported back through `BottomTabBarHeightCallbackContext`, which
 * is what `useBottomTabBarHeight()` reads — so every screen keeps padding
 * its content by the bar's *real* height instead of the stock bar's.
 */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const reportHeight = useContext(BottomTabBarHeightCallbackContext);
  const [barWidth, setBarWidth] = useState(0);

  // On an iPhone 14 (34 pt inset) this is the board's 22.
  const bottomGap = Math.max(insets.bottom - 12, MIN_BOTTOM_GAP);
  // Slots divide the capsule's inner width (inside its 1 pt border).
  const slotWidth = barWidth > 0 ? (barWidth - 2) / state.routes.length : 0;
  const pillX = useSharedValue(0);

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pillX.value }],
  }));

  // The pill's target is a pure function of the focused index and the
  // measured width. `firstPlacement` keeps it from sliding in from the left
  // edge the first time the bar is measured.
  useEffect(() => {
    if (slotWidth <= 0) return;
    const target = slotWidth * state.index + PILL_INSET;
    const firstPlacement = pillX.value === 0 && state.index === 0;

    pillX.value =
      reducedMotion || firstPlacement
        ? target
        : withTiming(target, { duration: theme.motion.duration.pill, easing: theme.motion.easing.press });
  }, [pillX, reducedMotion, slotWidth, state.index, theme.motion]);

  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: bottomGap + BAR_HEIGHT }}
      onLayout={(event) => reportHeight?.(event.nativeEvent.layout.height)}>
      {/* The page's own colour under the capsule and out to both edges, so
          nothing scrolling past shows in the gaps around the bar and orb —
          the capsule still floats, there's just nothing behind it to see. */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          top: -STRIP_OVERHANG,
          backgroundColor: theme.colors.background,
        }}
      />
      <View
        onLayout={(event) => setBarWidth(event.nativeEvent.layout.width)}
        style={{
          position: 'absolute',
          left: SIDE_MARGIN,
          right: SIDE_MARGIN + ORB_SIZE + ORB_GAP,
          bottom: bottomGap,
          height: BAR_HEIGHT,
          flexDirection: 'row',
          alignItems: 'center',
          borderRadius: theme.radius.pill,
          backgroundColor: theme.colors.card,
          // A white capsule on the light page measures 1.03:1, so the
          // hairline is what tells where the bar ends.
          borderWidth: theme.borderWidth.hairline,
          borderColor: theme.colors.border,
          boxShadow: theme.elevation.tabBar,
        }}>
        {slotWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                left: 0,
                top: (BAR_HEIGHT - 2 - PILL_HEIGHT) / 2,
                height: PILL_HEIGHT,
                width: Math.max(0, slotWidth - PILL_INSET * 2),
                borderRadius: theme.radius.pill,
                backgroundColor: theme.colors.accentMuted,
              },
              pillStyle,
            ]}
          />
        ) : null}

        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const label = typeof options.title === 'string' ? options.title : route.name;
          const focused = state.index === index;
          const icon = TAB_ICONS[route.name] ?? 'tab-home';

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (focused || event.defaultPrevented) return;
            void hapticFor('selection');
            navigateToTab(route.key);
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onPress={onPress}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              style={{ flex: 1, height: BAR_HEIGHT - 2, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={icon} size={24} strokeWidth={1.9} color={theme.colors.textSubtle} />
              {/* The lit icon is a second layer that fades in on mount, so
                  the colour change is the board's 260 ms without animating
                  an SVG stroke. */}
              {focused ? <LitIcon name={icon} /> : null}
            </Pressable>
          );
        })}
      </View>

      <AureyOrb bottom={bottomGap + (BAR_HEIGHT - ORB_SIZE) / 2} />
    </View>
  );
}

function LitIcon({ name }: { name: IconName }) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) return;
    opacity.value = withTiming(1, { duration: 260, easing: theme.motion.easing.press });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute' }, style]}>
      <Icon name={name} size={24} strokeWidth={1.9} color={theme.colors.accent} />
    </Animated.View>
  );
}
