import { router, useFocusEffect, usePathname, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { AureyMark } from '@/components/ui/aurey-mark';
import { Breathe } from '@/components/ui/breathe';
import { hapticFor } from '@/components/ui/haptics';
import { GradientFill } from '@/components/ui/hero';
import { Icon, type IconName } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { AureyMetrics } from '@/constants/theme';
import {
  dismissAureyAttention,
  evaluateAureyAttention,
  type AureyAttention,
} from '@/features/aurey/aurey-attention';
import { useAureyPresence } from '@/features/aurey/aurey-presence';
import { parseAureyScreenContext } from '@/features/aurey/aurey-routing';
import { useTheme } from '@/hooks/use-theme';

export const ORB_SIZE = AureyMetrics.orb;
const RING_RADIUS = AureyMetrics.orbRingRadius;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const MENU_WIDTH = 236;
const MENU_GAP = 12;
/** Used until the menu reports its real height (two 52 pt rows + padding + border). */
const MENU_HEIGHT_GUESS = 123;
const HALO_CYCLES = 3;
const HALO_REST_MS = 600;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * Aurey's door on the tab roots, beside the bar: a tap opens the half sheet
 * (the same one the bubble opens, via the provider), a 450 ms hold fills a
 * ring (starting at 120 ms, so a plain tap never shows it) and opens a
 * two-item menu.
 *
 * `Pressable`'s own `delayLongPress` tells the two apart: once the long press
 * fires, `onPress` doesn't — no gesture-handler composition needed.
 * `bottom` is the orb's distance from the screen's bottom edge. At rest the
 * orb is still: only a pending attention (a deadline close) makes it glow.
 */
export function AureyOrb({ bottom }: { bottom: number }) {
  const theme = useTheme();
  const pathname = usePathname();
  const presence = useAureyPresence();
  const reducedMotion = useReducedMotion();
  const orbRef = useRef<View>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [attention, setAttention] = useState<AureyAttention>({ active: false, reason: '' });
  // The dot's breathing and the halo must not run while a pushed screen covers the tabs.
  const [focused, setFocused] = useState(true);

  const scale = useSharedValue(1);
  const fade = useSharedValue(1);
  const ring = useSharedValue(0);
  const halo = useSharedValue(0);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      setFocused(true);
      evaluateAureyAttention().then((result) => {
        if (!cancelled) setAttention(result);
      });
      return () => {
        cancelled = true;
        setFocused(false);
      };
    }, []),
  );

  // Three soft pulses, then still: an endless loop on something seen a hundred
  // times a day would tire more than it informs.
  useFocusEffect(
    useCallback(() => {
      if (!attention.active || reducedMotion) return;
      halo.set(0);
      halo.set(
        withRepeat(
          withSequence(
            withTiming(1, { duration: theme.motion.duration.halo, easing: theme.motion.easing.out }),
            withDelay(HALO_REST_MS, withTiming(0, { duration: 0 })),
          ),
          HALO_CYCLES,
          false,
        ),
      );
      return () => {
        cancelAnimation(halo);
        halo.set(0);
      };
    }, [attention.active, reducedMotion, halo, theme.motion]),
  );

  const clearAttention = () => {
    if (!attention.active) return;
    setAttention({ active: false, reason: '' });
    void dismissAureyAttention();
  };

  const openSheet = () => {
    void hapticFor('menuOpened');
    clearAttention();
    // Measured at the touch rather than derived from the window size: with
    // transparent system bars on Android the window height may not match the screen.
    orbRef.current?.measureInWindow((x, y, width, height) => {
      presence?.openSheet({
        origin: { x: x + width / 2, y: y + height / 2, size: width },
        screenContext: parseAureyScreenContext(pathname),
      });
    });
  };

  const openMenu = () => {
    void hapticFor('menuOpened');
    ring.set(0);
    setMenuOpen(true);
  };

  const go = (href: Href) => {
    setMenuOpen(false);
    clearAttention();
    router.push(href);
  };

  const orbStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }], opacity: fade.get() }));
  const haloStyle = useAnimatedStyle(() => ({
    opacity: 0.28 * (1 - halo.get()),
    transform: [{ scale: 1 + 0.35 * halo.get() }],
  }));
  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: RING_CIRCUMFERENCE * (1 - ring.get()) }));

  return (
    <>
      <Pressable
        ref={orbRef}
        accessibilityRole="button"
        accessibilityLabel="Aurey. Tieni premuto per le opzioni"
        accessibilityHint="Apre la conversazione"
        accessibilityActions={[{ name: 'longpress', label: 'Opzioni di Aurey' }]}
        onAccessibilityAction={openMenu}
        delayLongPress={theme.motion.duration.hold}
        hitSlop={AureyMetrics.orbHitSlop}
        onPressIn={() => {
          const timing = { duration: theme.motion.duration.pressIn, easing: theme.motion.easing.press };
          if (reducedMotion) {
            fade.set(withTiming(0.85, timing));
            return;
          }
          scale.set(withTiming(0.94, timing));
          ring.set(
            withDelay(
              theme.motion.duration.holdDelay,
              withTiming(1, {
                duration: theme.motion.duration.hold - theme.motion.duration.holdDelay,
                easing: Easing.linear,
              }),
            ),
          );
        }}
        onPressOut={() => {
          const timing = { duration: theme.motion.duration.press, easing: theme.motion.easing.press };
          scale.set(withTiming(1, timing));
          fade.set(withTiming(1, timing));
          cancelAnimation(ring);
          ring.set(0);
        }}
        onPress={openSheet}
        onLongPress={openMenu}
        style={{ position: 'absolute', right: 24, bottom, width: ORB_SIZE, height: ORB_SIZE }}>
        {attention.active && !reducedMotion ? (
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { borderRadius: theme.radius.pill, backgroundColor: theme.colors.accent },
              haloStyle,
            ]}
          />
        ) : null}
        <Animated.View
          style={[
            {
              width: ORB_SIZE,
              height: ORB_SIZE,
              borderRadius: theme.radius.pill,
              boxShadow: theme.elevation.orb,
            },
            orbStyle,
          ]}>
          <View
            style={{
              flex: 1,
              borderRadius: theme.radius.pill,
              overflow: 'hidden',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <GradientFill gradient={theme.hero.orb} />
            <AureyMark size={AureyMetrics.orbMark} color={theme.hero.on} thinking={presence?.busy ?? false} />
          </View>
          {attention.active ? <AttentionDot focused={focused} /> : null}
          {reducedMotion ? null : (
            <Svg
              width={AureyMetrics.orbRing}
              height={AureyMetrics.orbRing}
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: -(AureyMetrics.orbRing - ORB_SIZE) / 2,
                left: -(AureyMetrics.orbRing - ORB_SIZE) / 2,
                transform: [{ rotate: '-90deg' }],
              }}>
              <AnimatedCircle
                cx={AureyMetrics.orbRing / 2}
                cy={AureyMetrics.orbRing / 2}
                r={RING_RADIUS}
                stroke={theme.colors.accent}
                strokeWidth={AureyMetrics.orbRingStroke}
                strokeLinecap="round"
                fill="none"
                strokeDasharray={`${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
                animatedProps={ringProps}
              />
            </Svg>
          )}
        </Animated.View>
      </Pressable>

      <Modal visible={menuOpen} transparent animationType="none" onRequestClose={() => setMenuOpen(false)}>
        <Pressable
          accessibilityLabel="Chiudi"
          onPress={() => setMenuOpen(false)}
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.scrimLight }]}
        />
        <OrbMenu bottom={bottom + ORB_SIZE + MENU_GAP} onSelect={go} />
      </Modal>
    </>
  );
}

/** Breathes only while the tabs are in view; out of focus it is a still dot. */
function AttentionDot({ focused }: { focused: boolean }) {
  const theme = useTheme();
  const style = {
    position: 'absolute',
    top: 0,
    right: 0,
    width: AureyMetrics.orbDot,
    height: AureyMetrics.orbDot,
    borderRadius: AureyMetrics.orbDot / 2,
    backgroundColor: theme.colors.warm,
    borderWidth: 2,
    borderColor: theme.colors.background,
  } as const;
  return focused ? <Breathe accessible={false} style={style} /> : <View accessible={false} style={style} />;
}

const MENU_ITEMS: { icon: IconName; label: string; href: Href }[] = [
  { icon: 'open-full', label: 'Apri a schermo intero', href: '/assistant' },
  { icon: 'sliders', label: 'Personalizza Aurey', href: '/assistant-style' },
];

/** Grows out of the orb's centre; the animation runs on mount. */
function OrbMenu({ bottom, onSelect }: { bottom: number; onSelect: (href: Href) => void }) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);
  const [height, setHeight] = useState(MENU_HEIGHT_GUESS);

  useEffect(() => {
    progress.value = withTiming(1, {
      duration: reducedMotion ? theme.motion.duration.reduced : theme.motion.duration.menu,
      easing: reducedMotion ? Easing.linear : theme.motion.easing.press,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const style = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: reducedMotion
      ? []
      : [{ translateY: (1 - progress.value) * 6 }, { scale: 0.92 + progress.value * 0.08 }],
  }));

  return (
    <Animated.View
      accessibilityRole="menu"
      accessibilityLabel="Opzioni di Aurey"
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
      style={[
        {
          position: 'absolute',
          right: 24,
          bottom,
          width: MENU_WIDTH,
          padding: 6,
          borderRadius: theme.radius.menu,
          backgroundColor: theme.colors.card,
          borderWidth: theme.borderWidth.hairline,
          borderColor: theme.colors.border,
          boxShadow: theme.elevation.menu,
          // The orb's centre: 24 from the menu's right edge, and half an orb plus the gap below it.
          // React Native requires all three values (x, y, z): a two-value array throws.
          transformOrigin: [MENU_WIDTH - ORB_SIZE / 2, height + MENU_GAP + ORB_SIZE / 2, 0],
        },
        style,
      ]}>
      {MENU_ITEMS.map((item, index) => (
        <View key={item.label}>
          {index > 0 ? (
            <View
              style={{
                height: 1,
                backgroundColor: theme.colors.border,
                marginVertical: 2,
                marginHorizontal: 12,
              }}
            />
          ) : null}
          <PressableScale
            accessibilityRole="menuitem"
            onPress={() => onSelect(item.href)}
            style={{
              minHeight: 52,
              paddingHorizontal: 12,
              borderRadius: theme.radius.md,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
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
              <Icon name={item.icon} size={16} strokeWidth={2} color={theme.colors.accent} />
            </View>
            <Text style={{ fontFamily: theme.fontFamily.medium, fontSize: 15, lineHeight: 20 }}>
              {item.label}
            </Text>
          </PressableScale>
        </View>
      ))}
    </Animated.View>
  );
}
