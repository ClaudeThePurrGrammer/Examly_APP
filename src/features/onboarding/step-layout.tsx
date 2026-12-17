import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FadeIn } from '@/components/ui/fade-in';
import { GradientFill, HeroScene } from '@/components/ui/hero';
import { IconButton } from '@/components/ui/icon-button';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

/** Benvenuto, accesso, semestre, studio, Aurey, pronto. */
export const ONBOARDING_STEPS = 6;

/** Back button and "Salta" share one 40 pt row with the progress. */
const TOP_CONTROL = 40;
const TOP_GAP = 12;

export type StepLayoutProps = {
  /**
   * Position in the segmented progress. Absent = a screen that is not part of the flow (the
   * login a returning student sees): no progress bar, no "Passo n di N", no back button.
   */
  step?: number;
  title?: string;
  subtitle?: string;
  /**
   * The welcome step's card body (logo and title, centred in a tall card, no back button).
   * Replaces the title / subtitle block.
   */
  welcome?: React.ReactNode;
  /** Shown centred above the title in the card (Aurey's orb, the logo); centres the text too. */
  visual?: React.ReactNode;
  /** Sits to the right of the text block in the card (the "Pronto" check); also switches to the 34/40 title. */
  aside?: React.ReactNode;
  /** Entrance delay of the title block; the boards use 140 ms, Aurey's step 200 ms. */
  titleDelay?: number;
  /**
   * Present = the step can be left without filling it in: "Salta" appears at the top right and
   * calls this. Absent on the steps that cannot be skipped (welcome, account, the last one).
   */
  onSkip?: () => void;
  /** Pinned to the bottom, above the safe-area inset: the step's CTA (and a text link under it). */
  footer: React.ReactNode;
  children: React.ReactNode;
};

/**
 * Shared frame of the onboarding steps. On the page: a fixed top row (back, the segmented progress,
 * "Salta" when the step can be skipped) with "Passo n di N" under it. Then the step's main card, the
 * green scene with its halos, holding what the step is about (title and subtitle, the step's visual),
 * and the step's own sections under it. The CTA is pinned at the bottom over a fade.
 *
 * Sections inside `children` own their entrances (sibling `FadeIn`s with the boards' 140 / 200 /
 * 260 ms offsets), so nothing here wraps them.
 */
export function StepLayout({
  step,
  title,
  subtitle,
  welcome,
  visual,
  aside,
  titleDelay = 140,
  onSkip,
  footer,
  children,
}: StepLayoutProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();

  // When the title or subtitle changes while the screen stays (login <-> sign-up), the new words come
  // in with a short rise instead of snapping. The first render is left to the entrance above.
  const swap = useSharedValue(1);
  const lastWords = useRef(`${title}|${subtitle}`);
  useEffect(() => {
    const words = `${title}|${subtitle}`;
    if (words === lastWords.current) return;
    lastWords.current = words;
    swap.set(0);
    swap.set(
      withTiming(1, {
        duration: reducedMotion ? theme.motion.duration.reduced : theme.motion.duration.menu,
        easing: theme.motion.easing.out,
      }),
    );
  }, [title, subtitle, reducedMotion, swap, theme.motion]);
  const swapStyle = useAnimatedStyle(() => ({
    opacity: swap.get(),
    transform: [{ translateY: reducedMotion ? 0 : (1 - swap.get()) * 8 }],
  }));
  const insets = useSafeAreaInsets();
  const [footerHeight, setFooterHeight] = useState(0);

  const inFlow = step !== undefined;
  const showBack = inFlow && !welcome;
  const showTopRow = inFlow || Boolean(onSkip);
  const titleStyle = aside ? theme.typeV2.stepTitleLarge : theme.typeV2.stepTitle;
  const fade = `${theme.colors.background}00`;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Fixed while the step scrolls, so back and "Salta" are always in reach. */}
      <View
        style={{
          paddingTop: insets.top + 9,
          paddingHorizontal: theme.spacing.gutter,
          paddingBottom: showTopRow ? 14 : 0,
          gap: 8,
          backgroundColor: theme.colors.background,
        }}>
        {showTopRow ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: TOP_GAP, height: TOP_CONTROL }}>
            {showBack ? (
              <IconButton
                icon="chevron-left"
                label="Indietro"
                tone="neutral"
                diameter={TOP_CONTROL}
                strokeWidth={2.2}
                onPress={() => router.back()}
              />
            ) : null}
            <View style={{ flex: 1 }}>{step !== undefined ? <StepProgress step={step} /> : null}</View>
            {onSkip ? <SkipButton onPress={onSkip} /> : null}
          </View>
        ) : null}
        {inFlow ? (
          <Text
            style={{
              ...theme.typeV2.metaLabel,
              color: theme.colors.textSubtle,
              // Under the first segment, as the bar starts after the back button.
              paddingLeft: showBack ? TOP_CONTROL + TOP_GAP : 0,
            }}>
            {`Passo ${step} di ${ONBOARDING_STEPS}`}
          </Text>
        ) : null}
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        overScrollMode="never"
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: 6,
          paddingHorizontal: theme.spacing.gutter,
          // Clears the pinned footer, whatever its height turns out to be.
          paddingBottom: footerHeight + theme.spacing.xl,
          gap: theme.spacing.xl,
        }}>
        {/* The step's main card. Two layers, as in `HeroCard`: the outer one carries the shadow,
            the scene clips its gradient and halos to the corners. */}
        <View style={{ borderRadius: theme.radius.panel, boxShadow: theme.elevation.heroCard }}>
          <HeroScene
            // Each board lays its halos out differently: welcome, Aurey, or the single light one.
            halos={welcome ? 'welcome' : step === 5 ? 'aurey' : 'light'}
            style={{
              flex: 0,
              borderRadius: theme.radius.panel,
              paddingTop: welcome ? 32 : 24,
              paddingBottom: welcome ? 32 : 26,
              paddingHorizontal: 22,
              minHeight: welcome ? 340 : undefined,
              justifyContent: welcome ? 'center' : undefined,
              gap: visual ? 14 : 0,
            }}>
            {welcome ? (
              <View style={{ alignItems: 'center', justifyContent: 'center', gap: 22 }}>{welcome}</View>
            ) : null}

            {visual ? <View style={{ alignItems: 'center' }}>{visual}</View> : null}

            {welcome ? null : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.lg }}>
                <FadeIn delay={titleDelay} style={{ flex: 1, alignItems: visual ? 'center' : undefined }}>
                  <Animated.View
                    style={[{ gap: theme.spacing.sm, alignItems: visual ? 'center' : undefined }, swapStyle]}>
                    <Text
                      accessibilityRole="header"
                      style={{
                        ...titleStyle,
                        color: theme.hero.on,
                        textAlign: visual ? 'center' : undefined,
                      }}>
                      {title}
                    </Text>
                    {subtitle ? (
                      <Text
                        style={{
                          ...theme.typeV2.body,
                          ...(visual ? theme.typeV2.lead : null),
                          color: theme.hero.onMuted,
                          textAlign: visual ? 'center' : undefined,
                          maxWidth: visual ? 290 : undefined,
                        }}>
                        {subtitle}
                      </Text>
                    ) : null}
                  </Animated.View>
                </FadeIn>
                {aside}
              </View>
            )}
          </HeroScene>
        </View>

        {children}
      </ScrollView>

      <View
        onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          paddingHorizontal: theme.spacing.gutter,
          paddingTop: 30,
          paddingBottom: insets.bottom + 18,
          gap: theme.spacing.xs,
        }}>
        {/* The board's fade: solid page colour up to 72 %, transparent at the top. */}
        <GradientFill
          gradient={{
            angle: 0,
            stops: [
              ['0', theme.colors.background],
              ['0.72', theme.colors.background],
              ['1', fade],
            ],
          }}
        />
        {footer}
      </View>
    </KeyboardAvoidingView>
  );
}

/** "Salta": a quiet pill at the end of the progress row, never the step's main action. */
function SkipButton({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel="Salta questo passo"
      hitSlop={8}
      onPress={onPress}
      style={{
        height: 36,
        paddingHorizontal: 16,
        borderRadius: theme.radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.card,
        borderWidth: theme.borderWidth.hairline,
        borderColor: theme.colors.border,
      }}>
      <Text
        style={{
          ...theme.typeV2.eyebrow,
          fontFamily: theme.fontFamily.semibold,
          color: theme.colors.textMuted,
        }}>
        Salta
      </Text>
    </PressableScale>
  );
}

/**
 * Seven 4 pt segments on the page: finished ones solid accent, the current one fills over 520 ms,
 * the rest stay on the track. Each step is its own screen, so the fill plays on mount.
 */
export function StepProgress({ step }: { step: number }) {
  const theme = useTheme();

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={`Passo ${step} di ${ONBOARDING_STEPS}`}
      accessibilityValue={{ min: 1, max: ONBOARDING_STEPS, now: step }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {Array.from({ length: ONBOARDING_STEPS }, (_, index) => {
        const position = index + 1;
        return (
          <View
            key={position}
            style={{
              flex: 1,
              height: 4,
              borderRadius: theme.radius.pill,
              overflow: 'hidden',
              // `toggleOff` is the "control is off" solid: a track that reads on the page in both themes.
              backgroundColor: position < step ? theme.colors.accent : theme.colors.toggleOff,
            }}>
            {position === step ? <SegmentFill /> : null}
          </View>
        );
      })}
    </View>
  );
}

function SegmentFill() {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(
      withTiming(1, {
        duration: reducedMotion ? theme.motion.duration.reduced : 520,
        easing: theme.motion.easing.out,
      }),
    );
    // Runs once at mount of this dedicated component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const style = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  return <Animated.View style={[{ height: 4, backgroundColor: theme.colors.accent }, style]} />;
}
