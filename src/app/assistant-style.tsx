import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View, type ViewProps } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { Button } from '@/components/ui/button';
import { FadeIn } from '@/components/ui/fade-in';
import { GradientFill } from '@/components/ui/hero';
import { IconButton } from '@/components/ui/icon-button';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { commitAureyMarkVariant, useAureyMarkVariant } from '@/features/aurey/mark-variant-store';
import { StyleMark } from '@/features/aurey/style-mark';
import { MARK_VARIANTS } from '@/features/aurey/style-variants';
import { useTheme } from '@/hooks/use-theme';
import type { AureyMarkVariant } from '@/types';

// Measures read off the board "Personalizza Aurey" (390 x 844).
const PREVIEW_TILE = 156;
const PREVIEW_MARK = 106;
const PREVIEW_HALO = 230;
const TILE_SIZE = 76;
const TILE_MARK = 48;
const ORB_SIZE = 62;
const ORB_MARK = 40;
const CHAT_TILE = 40;
const CHAT_MARK = 26;
const PREVIEW_RADIUS = 47;
const TILE_RADIUS = 24;
// The chat-title tile is 13 on the board; `radius.dateBox` is 12 and nothing sits at 13.
const CHAT_TILE_RADIUS = 13;

/**
 * The board's `pop`: opacity and a 0.9 -> 1 scale over 460 ms. Replays each time the
 * screen is focused, like FadeIn; reduced motion keeps only a quick fade.
 */
function PopIn({ style, children, ...rest }: ViewProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useFocusEffect(
    useCallback(() => {
      progress.set(0);
      progress.set(
        reducedMotion
          ? withTiming(1, { duration: theme.motion.duration.reduced })
          : withTiming(1, { duration: 460, easing: theme.motion.easing.out }),
      );
    }, [progress, reducedMotion, theme.motion]),
  );

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: reducedMotion ? 1 : 0.9 + 0.1 * progress.value }],
  }));

  return (
    <Animated.View style={[style, animatedStyle]} {...rest}>
      {children}
    </Animated.View>
  );
}

/** A soft radial glow; HeroScene's own halos cannot place the board's mint one at `bottom: 120`. */
function SceneHalo({
  id,
  size,
  color,
  opacity,
  stop = 0.68,
  style,
}: {
  id: string;
  size: number;
  color: string;
  opacity: number;
  stop?: number;
  style: object;
}) {
  return (
    <Svg pointerEvents="none" width={size} height={size} style={[{ position: 'absolute' }, style]}>
      <Defs>
        {/* CSS `circle` is farthest-corner: r is the half-diagonal, 70.71% of the side. */}
        <RadialGradient id={id} cx="50%" cy="50%" r="70.71%">
          <Stop offset="0" stopColor={color} stopOpacity={opacity} />
          <Stop offset={stop} stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
    </Svg>
  );
}

export default function AssistantStyleScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const stored = useAureyMarkVariant();
  // Until the student taps a tile, the screen shows the saved look.
  const [picked, setPicked] = useState<AureyMarkVariant | null>(null);
  const variant = picked ?? stored;
  const confirming = useRef(false);
  const [thinking, setThinking] = useState(false);
  const [focused, setFocused] = useState(true);

  // Infinite loops must not keep running under a screen pushed on top of this one.
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const current = MARK_VARIANTS.find((item) => item.id === variant) ?? MARK_VARIANTS[0];
  const spinning = thinking && focused && !reducedMotion;
  const ink = theme.hero.on;
  // The bubble look is a white bubble with a green spiral; the others are white ink.
  const bubbleInk = theme.colors.accentFill;

  const confirm = async () => {
    // Two quick taps would otherwise go back twice and leave /assistant too.
    if (confirming.current) return;
    confirming.current = true;
    try {
      await commitAureyMarkVariant(variant);
      router.back();
    } catch {
      confirming.current = false;
    }
  };

  const mark = (size: number, animated: boolean) => (
    <StyleMark
      variant={variant}
      size={size}
      color={ink}
      bubbleInk={bubbleInk}
      spinning={animated && spinning}
    />
  );

  const thinkingFg = thinking ? theme.colors.onAccentFill : theme.colors.text;

  return (
    <View style={{ flex: 1, overflow: 'hidden' }}>
      <GradientFill gradient={theme.hero.scene} />
      <SceneHalo
        id="personalizza-light"
        size={380}
        color={theme.hero.haloLight.color}
        opacity={theme.hero.haloLight.opacity}
        style={{ top: -120, right: -120 }}
      />
      <SceneHalo
        id="personalizza-mint"
        size={theme.hero.haloMintSoft.size}
        color={theme.hero.haloMintSoft.color}
        opacity={theme.hero.haloMintSoft.opacity}
        style={{ bottom: 120, left: -140 }}
      />

      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 9 }}>
        <FadeIn style={{ paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <IconButton icon="chevron-left" label="Indietro" tone="glass" onPress={() => router.back()} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text accessibilityRole="header" style={{ ...theme.typeV2.sceneTitle, color: theme.hero.on }}>
              Personalizza Aurey
            </Text>
            <Text style={{ ...theme.typeV2.bodySmall, color: theme.hero.onMuted }}>
              Scegli come ti appare
            </Text>
          </View>
        </FadeIn>

        {/* Preview: a 156 pt rounded square with its 230 pt glow behind it. */}
        <PopIn
          style={{ alignItems: 'center', justifyContent: 'center', marginTop: 22, height: PREVIEW_TILE }}>
          <SceneHalo
            id="personalizza-preview"
            size={PREVIEW_HALO}
            color={theme.hero.haloLight.color}
            // The board's preview glow is 0.22, stronger than the scene's 0.16 corner halo.
            opacity={0.22}
            stop={0.66}
            style={{ top: -10 }}
          />
          <GradientTile size={PREVIEW_TILE} radius={PREVIEW_RADIUS} shadow={theme.elevation.orbMark}>
            {mark(PREVIEW_MARK, true)}
          </GradientTile>
        </PopIn>

        <FadeIn
          delay={80}
          accessibilityRole="radiogroup"
          style={{ flexDirection: 'row', paddingHorizontal: 20, gap: 10, marginTop: 24 }}>
          {MARK_VARIANTS.map((item) => {
            const selected = item.id === variant;
            return (
              <PressableScale
                key={item.id}
                accessibilityRole="radio"
                accessibilityLabel={item.name}
                accessibilityState={{ checked: selected }}
                onPress={() => setPicked(item.id)}
                style={{ flex: 1, alignItems: 'center', gap: 8 }}>
                <View
                  style={{
                    width: TILE_SIZE,
                    height: TILE_SIZE,
                    borderRadius: TILE_RADIUS,
                    overflow: 'hidden',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: selected ? undefined : theme.hero.glassFill,
                    borderWidth: theme.borderWidth.thick,
                    borderColor: selected ? theme.hero.on : theme.hero.glassBorder,
                    transform: [{ scale: selected ? 1 : 0.94 }],
                  }}>
                  {selected ? <GradientFill gradient={theme.hero.orb} /> : null}
                  <StyleMark
                    variant={item.id}
                    size={TILE_MARK}
                    color={ink}
                    bubbleInk={bubbleInk}
                    spinning={false}
                  />
                </View>
                <Text
                  style={{
                    ...theme.typeV2.eyebrow,
                    color: theme.hero.on,
                    opacity: selected ? 1 : 0.75,
                    fontFamily: selected ? theme.fontFamily.semibold : theme.fontFamily.medium,
                  }}>
                  {item.name}
                </Text>
              </PressableScale>
            );
          })}
        </FadeIn>

        {/* Same content swapped in place: a new key replays the entrance. */}
        <FadeIn
          key={variant}
          duration={240}
          drift={6}
          style={{ marginTop: 18, paddingHorizontal: 28, gap: 6, alignItems: 'center' }}>
          <Text style={{ ...theme.typeV2.metric, color: theme.hero.on }}>{current.name}</Text>
          <Text style={{ ...theme.typeV2.bodySmall, color: theme.hero.onMuted, textAlign: 'center' }}>
            {current.description}
          </Text>
        </FadeIn>

        {/* The white panel: toggle, where the look appears, and the confirm button. */}
        <View
          style={{
            flex: 1,
            marginTop: 24,
            backgroundColor: theme.colors.background,
            borderTopLeftRadius: theme.radius.sheet,
            borderTopRightRadius: theme.radius.sheet,
            boxShadow: theme.elevation.sheet,
            paddingTop: 22,
            paddingHorizontal: 20,
            paddingBottom: Math.max(insets.bottom, 16),
            gap: 18,
          }}>
          <PressableScale
            accessibilityRole="button"
            accessibilityState={{ selected: thinking }}
            onPress={() => setThinking((on) => !on)}
            style={{
              minHeight: 52,
              borderRadius: theme.radius.pill,
              borderWidth: theme.borderWidth.hairline,
              borderColor: thinking ? theme.colors.accentFill : theme.colors.border,
              backgroundColor: thinking ? theme.colors.accentFill : theme.colors.card,
              boxShadow: thinking ? theme.elevation.primary : theme.elevation.card,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text
              style={{
                fontFamily: theme.fontFamily.semibold,
                fontSize: 15,
                lineHeight: 20,
                color: thinkingFg,
              }}>
              {thinking ? 'Ferma l’anteprima' : 'Guarda come si muove'}
            </Text>
          </PressableScale>
          <Text style={{ ...theme.typeV2.footnote, color: theme.colors.textSubtle, marginTop: -6 }}>
            È quello che vedi quando Aurey sta preparando una risposta.
          </Text>

          <View style={{ gap: 10 }}>
            <Text
              style={{
                ...theme.typeV2.sectionLabel,
                color: theme.colors.textSubtle,
                textTransform: 'uppercase',
              }}>
              Dove la vedrai
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <GradientTile size={ORB_SIZE} radius={theme.radius.pill} shadow={theme.elevation.orbPanel}>
                {mark(ORB_MARK, true)}
              </GradientTile>
              <Text style={{ ...theme.typeV2.bodySmall, color: theme.colors.textMuted, flex: 1 }}>
                Il pulsante in basso, accanto alla barra, e il titolo della chat.
              </Text>
              <GradientTile size={CHAT_TILE} radius={CHAT_TILE_RADIUS}>
                {mark(CHAT_MARK, true)}
              </GradientTile>
            </View>
          </View>

          <View style={{ flex: 1 }} />
          <Button size="large" label="Usa questo aspetto" onPress={confirm} />
        </View>
      </ScrollView>
    </View>
  );
}

/** A rounded square (or disc) in the orb's 150deg green, the base every mark sits on in this board. */
function GradientTile({
  size,
  radius,
  shadow,
  children,
}: {
  size: number;
  radius: number;
  shadow?: string;
  children: ReactNode;
}) {
  const theme = useTheme();
  // Two layers like HeroCard: the outer carries the shadow, the inner clips the gradient.
  return (
    <View style={{ width: size, height: size, borderRadius: radius, boxShadow: shadow }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <GradientFill gradient={theme.hero.orb} />
        {children}
      </View>
    </View>
  );
}
