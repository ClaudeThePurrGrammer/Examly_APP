import { useContext, useEffect, useState } from 'react';
import { Image, Pressable, View, type ImageSourcePropType } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
// From `expo-router/tabs`, not `@react-navigation/bottom-tabs`: expo-router
// vendors its own copy of the navigator, and the two packages' height
// contexts are different objects. Screens read the height with
// `useBottomTabBarHeight` from expo-router, so the bar has to report it into
// expo-router's context or every screen silently keeps the stock padding.
import {
  BottomTabBarHeightCallbackContext,
  type BottomTabBarProps,
} from 'expo-router/tabs';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { hapticFor } from '@/components/ui/haptics';
import { useTheme } from '@/hooks/use-theme';

/**
 * The bar itself: a capsule that floats over the page instead of sitting
 * welded to the bottom edge (docs/design-language.md §9.3 — depth, not
 * borders). Numbers are the ones the prototype was judged on: 62pt tall,
 * 16pt of air on each side, a 48pt pill inside it with 7pt of margin.
 */
const BAR_HEIGHT = 62;
const BAR_MARGIN = 16;
const PILL_HEIGHT = 48;
const PILL_INSET = 6;
/** Air between the capsule and the home indicator when the device has none. */
const MIN_BOTTOM_GAP = 12;

/**
 * Official tab-bar PNGs (assets/images/tabIcons) — solid black-on-transparent
 * masks tinted at runtime. Always require the base file; React Native picks
 * the matching @2x/@3x for the device's pixel density.
 */
const TAB_ICONS = {
  index: require('../../../assets/images/tabIcons/home.png'),
  calendario: require('../../../assets/images/tabIcons/calendar.png'),
  esami: require('../../../assets/images/tabIcons/exams.png'),
  progressi: require('../../../assets/images/tabIcons/progress.png'),
} satisfies Record<string, ImageSourcePropType>;

function iconFor(routeName: string): ImageSourcePropType {
  return TAB_ICONS[routeName as keyof typeof TAB_ICONS] ?? TAB_ICONS.index;
}

/**
 * Custom bottom bar for the four tabs.
 *
 * Two things it does that the stock bar can't: it floats as a rounded
 * capsule detached from the screen edge, and the selected tab is marked by
 * a pill that *slides* between slots rather than appearing under the new
 * tab. The slide is a Reanimated worklet driven by the navigator's own
 * index, so it runs on the UI thread and stays in step with the screen
 * transition even when JS is busy.
 *
 * Height is reported back through `BottomTabBarHeightCallbackContext`, which
 * is what `useBottomTabBarHeight()` reads — so every screen keeps padding
 * its content by the bar's *real* height (capsule + the gap below it)
 * instead of the stock bar's.
 */
export function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const reportHeight = useContext(BottomTabBarHeightCallbackContext);
  const [barWidth, setBarWidth] = useState(0);

  const bottomGap = Math.max(insets.bottom, MIN_BOTTOM_GAP);
  const slotWidth = barWidth > 0 ? barWidth / state.routes.length : 0;
  const pillX = useSharedValue(0);

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pillX.value }],
  }));

  // The pill's target is a pure function of the focused index and the
  // measured width. `firstPlacement` is what keeps it from sliding in from
  // the left edge the first time the bar is measured: the first position is
  // set outright, every later one animates.
  useEffect(() => {
    if (slotWidth <= 0) return;
    const target = slotWidth * state.index + PILL_INSET;
    const firstPlacement = pillX.value === 0 && state.index === 0;

    pillX.value =
      reducedMotion || firstPlacement
        ? target
        : withTiming(target, {
            duration: 420,
            // The prototype's curve: leaves fast, settles slowly, never bounces.
            easing: Easing.bezier(0.22, 1, 0.36, 1),
          });
  }, [pillX, reducedMotion, slotWidth, state.index]);

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: BAR_MARGIN,
        right: BAR_MARGIN,
        bottom: bottomGap,
      }}
      onLayout={(event) => {
        setBarWidth(event.nativeEvent.layout.width);
        // What screens should clear: the capsule plus the air beneath it.
        reportHeight?.(event.nativeEvent.layout.height + bottomGap);
      }}>
      {/* The page's own colour, filling the strip under the capsule and out
          to both edges. Without it a list scrolling past appeared in the gap
          below the bar and beside it, which read as the content running over
          the bar rather than under it. The capsule still floats — there is
          simply nothing left behind it to see. */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: -BAR_MARGIN,
          right: -BAR_MARGIN,
          bottom: -bottomGap,
          top: 0,
          backgroundColor: theme.colors.background,
        }}
      />
      <View
        style={[
          {
            height: BAR_HEIGHT,
            flexDirection: 'row',
            alignItems: 'center',
            borderRadius: theme.radius.pill,
            backgroundColor: theme.colors.card,
            overflow: 'hidden',
          },
          theme.shadows.md,
          // The hairline is in both themes here, which is the exception to
          // `Surface`'s rule. A white capsule on the light page measures
          // 1.03:1 — no edge at all — so the only thing separating it from
          // the page was a soft shadow, and on device that isn't enough to
          // tell where the bar ends and the page begins. The border reads at
          // 1.27:1 against the capsule.
          {
            borderWidth: theme.borderWidth.hairline,
            borderColor: theme.colors.border,
          },
        ]}>
        {slotWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                left: 0,
                top: (BAR_HEIGHT - PILL_HEIGHT) / 2,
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
          const label =
            typeof options.title === 'string' ? options.title : route.name;
          const focused = state.index === index;
          const color = focused ? theme.colors.accent : theme.colors.textSubtle;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (focused || event.defaultPrevented) return;
            void hapticFor('selection');
            navigation.navigate(route.name);
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onPress={onPress}
              onLongPress={() =>
                navigation.emit({ type: 'tabLongPress', target: route.key })
              }
              style={{
                flex: 1,
                height: BAR_HEIGHT,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 3,
              }}>
              <Image
                source={iconFor(route.name)}
                resizeMode="contain"
                style={{ width: 22, height: 22, tintColor: color }}
              />
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: focused ? theme.fontFamily.bold : theme.fontFamily.medium,
                  fontSize: 11,
                  lineHeight: 14,
                  letterSpacing: 0.2,
                  color,
                }}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
