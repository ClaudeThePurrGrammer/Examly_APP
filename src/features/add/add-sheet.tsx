import { useEffect, type ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import { Breathe } from "@/components/ui/breathe";
import { FadeIn } from "@/components/ui/fade-in";
import { PressableScale } from "@/components/ui/pressable-scale";
import { Text } from "@/components/ui/text";
import { useReducedMotion } from "@/components/ui/use-reduced-motion";
import { ADD } from "@/constants/copy";
import {
  AddIcon,
  PreviewCard,
  type AddIconName,
} from "@/features/add/add-parts";
import type { PreviewModel } from "@/features/add/add-logic";
import { Appear, ErrorLine } from "@/features/onboarding/onboarding-ui";
import { useKeyboardOverlap } from "@/hooks/use-keyboard-overlap";
import { useTheme } from "@/hooks/use-theme";

export type AddFooter = {
  /** The line above the button; omitted on scenes that only offer one action. */
  helper?: string;
  helperGood?: boolean;
  /** The write failed: shown above the button, in the warm error style. */
  error?: string | null;
  label: string;
  /** Filled green when true. The button is still pressable when false: it explains what is missing. */
  active: boolean;
  onPress: () => void;
};

export type AddSheetProps = {
  eyebrow: string;
  title: string;
  /** The edit sheets set the title one step smaller (24/30 against 28/34). */
  compactTitle?: boolean;
  /** Right of the title: `AddRing`, `AddDisc`, or nothing while loading. */
  badge?: ReactNode;
  intro?: string;
  onCancel: () => void;
  footer?: AddFooter;
  /** A full-sheet confirmation drawn over everything once the save went through. */
  done?: ReactNode;
  children: ReactNode;
};

/**
 * Body of every "Aggiungi …" sheet: Annulla, a title with a progress badge,
 * the form, and Salva pinned at the bottom with a line that says what is
 * still missing. It replaces `FormSheetScaffold`'s top Annulla/Salva bar,
 * which the boards don't have: Salva sits under the thumb, and it is the
 * helper line, not a greyed-out label, that explains why it can't go yet.
 *
 * ponytail: the native formSheet draws the grabber, so the board's grabber is
 * not repeated here.
 */
export function AddSheet({
  eyebrow,
  title,
  compactTitle = false,
  badge,
  intro,
  onCancel,
  footer,
  done,
  children,
}: AddSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  // Not KeyboardAvoidingView: inside the native formSheet its math is off (see the hook).
  // The outer view keeps its size and is what gets measured; the inner one gives the
  // keyboard its room, and the pinned footer, positioned inside it, rides up with it.
  // Destructured on purpose: a worklet that closes over the whole object would try to copy `ref`
  // (a native view) to the UI runtime and throw.
  const {
    ref: keyboardRef,
    overlap: keyboardOverlap,
    visible: keyboardVisible,
  } = useKeyboardOverlap();
  const keyboardRoom = useAnimatedStyle(() => ({
    marginBottom: keyboardOverlap.get(),
  }));

  return (
    <View
      ref={keyboardRef}
      style={{ flex: 1, backgroundColor: theme.colors.background }}
    >
      <Animated.View style={[{ flex: 1 }, keyboardRoom]}>
        {/*
        Annulla is an overlay pinned to the top, as in the boards, and the scroll
        content reserves its space with paddingTop (HEADER_RESERVE) instead of
        relying on a sibling row. A sibling row let the ScrollView start at the
        sheet's top edge on device, so the eyebrow printed over "Annulla".
        The top 20 pt are the native grabber's.
      */}
        <View
          pointerEvents="box-none"
          style={{ position: "absolute", top: 0, left: 0, right: 0, zIndex: 3 }}
        >
          <View
            style={{
              height: 56,
              paddingTop: 20,
              paddingHorizontal: 20,
              justifyContent: "center",
              alignItems: "flex-start",
              backgroundColor: theme.colors.background,
            }}
          >
            {/* Once saved there is nothing left to cancel: the confirmation owns the way on. */}
            {done ? null : (
              <Pressable
                accessibilityRole="button"
                hitSlop={12}
                onPress={onCancel}
              >
                <Text
                  style={{
                    ...theme.typeV2.button,
                    fontFamily: theme.fontFamily.regular,
                    color: theme.colors.textMuted,
                  }}
                >
                  {ADD.cancel}
                </Text>
              </Pressable>
            )}
          </View>
          <EdgeFade color={theme.colors.background} height={16} flip />
        </View>

        <ScrollView
          // Behind the confirmation the form must not be reachable by a screen reader.
          importantForAccessibility={done ? "no-hide-descendants" : "auto"}
          accessibilityElementsHidden={!!done}
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: HEADER_RESERVE,
            // Clear of the pinned footer: helper + 56 button + padding.
            paddingBottom: 170 + insets.bottom,
            gap: 20,
          }}
        >
          <FadeIn delay={140} style={{ gap: 20 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: 16,
              }}
            >
              <View style={{ flex: 1, gap: 4 }}>
                <Text
                  style={{
                    ...theme.typeV2.sectionLabel,
                    fontSize: 11,
                    letterSpacing: 0.88,
                    fontFamily: theme.fontFamily.semibold,
                    textTransform: "uppercase",
                    color: theme.colors.accent,
                  }}
                >
                  {eyebrow}
                </Text>
                <Text
                  accessibilityRole="header"
                  style={{
                    ...theme.typeV2.pageTitle,
                    ...(compactTitle ? { fontSize: 24, lineHeight: 30 } : null),
                    color: theme.colors.text,
                  }}
                >
                  {title}
                </Text>
              </View>
              {badge}
            </View>
            {intro ? (
              <Text
                style={{ ...theme.typeV2.body, color: theme.colors.textMuted }}
              >
                {intro}
              </Text>
            ) : null}
          </FadeIn>
          {children}
        </ScrollView>

        {footer ? (
          <View
            pointerEvents="box-none"
            importantForAccessibility={done ? "no-hide-descendants" : "auto"}
            accessibilityElementsHidden={!!done}
            style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}
          >
            <EdgeFade color={theme.colors.background} height={34} />
            <View
              style={{
                backgroundColor: theme.colors.background,
                paddingHorizontal: 20,
                // On the keyboard the home-indicator inset is the keyboard's, not ours.
                paddingBottom: keyboardVisible ? 12 : 20 + insets.bottom,
                gap: 10,
              }}
            >
              {footer.error ? <ErrorLine message={footer.error} /> : null}
              {footer.helper ? (
                <Text
                  style={{
                    ...theme.typeV2.footnote,
                    textAlign: "center",
                    fontFamily: theme.fontFamily.medium,
                    color: footer.helperGood
                      ? theme.colors.accent
                      : theme.colors.textSubtle,
                  }}
                >
                  {footer.helper}
                </Text>
              ) : null}
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={footer.label}
                accessibilityState={{ disabled: !footer.active }}
                accessibilityHint={footer.helper}
                onPress={footer.onPress}
                style={{
                  minHeight: 56,
                  borderRadius: theme.radius.pill,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: footer.active
                    ? theme.colors.accentFill
                    : theme.colors.border,
                  boxShadow: footer.active
                    ? theme.elevation.primary
                    : undefined,
                }}
              >
                <Text
                  style={{
                    ...theme.typeV2.button,
                    color: footer.active
                      ? theme.colors.onAccentFill
                      : theme.colors.textSubtle,
                  }}
                >
                  {footer.label}
                </Text>
              </PressableScale>
            </View>
          </View>
        ) : null}

        {done ? (
          <View
            accessibilityViewIsModal
            importantForAccessibility="yes"
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: theme.colors.background,
            }}
          >
            <Appear duration={280} style={{ flex: 1 }}>
              {done}
            </Appear>
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

/** Space the overlaid Annulla bar takes at the top of the scroll content (board: padding-top 68). */
const HEADER_RESERVE = 68;

/** A ramp that lets scrolled content slide under a pinned bar instead of being cut by it; `flip` fades downward. */
function EdgeFade({
  color,
  height,
  flip = false,
}: {
  color: string;
  height: number;
  flip?: boolean;
}) {
  const id = flip ? "addHeaderFade" : "addFooterFade";
  return (
    <Svg width="100%" height={height} pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={flip ? 1 : 0} />
          <Stop offset="1" stopColor={color} stopOpacity={flip ? 0 : 1} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height={height} fill={`url(#${id})`} />
    </Svg>
  );
}

// --- Confirmation ------------------------------------------------------------

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** 88 pt green disc: a halo swells and fades behind it while the check draws itself. */
function DoneMark() {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const halo = useSharedValue(0);
  const draw = useSharedValue(reducedMotion ? 1 : 0);

  // Started once, at mount of this dedicated component.
  useEffect(() => {
    if (reducedMotion) return;
    halo.set(
      withDelay(
        120,
        withTiming(1, { duration: 900, easing: theme.motion.easing.press }),
      ),
    );
    draw.set(
      withDelay(
        160,
        withTiming(1, { duration: 420, easing: theme.motion.easing.out }),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const haloStyle = useAnimatedStyle(() => ({
    opacity: 0.125 * (1 - halo.value),
    transform: [{ scale: 0.8 + 0.9 * halo.value }],
  }));
  const pathProps = useAnimatedProps(() => ({
    strokeDashoffset: 30 * (1 - draw.value),
  }));

  return (
    <View
      style={{
        width: 88,
        height: 88,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 10,
      }}
    >
      <Animated.View
        style={[
          {
            position: "absolute",
            width: 88,
            height: 88,
            borderRadius: theme.radius.pill,
            backgroundColor: theme.colors.accentFill,
          },
          haloStyle,
        ]}
      />
      <View
        style={{
          width: 88,
          height: 88,
          borderRadius: theme.radius.pill,
          backgroundColor: theme.colors.accentFill,
          alignItems: "center",
          justifyContent: "center",
          boxShadow: theme.elevation.primary,
        }}
      >
        <Svg width={40} height={40} viewBox="0 0 24 24" fill="none">
          <AnimatedPath
            d="M5 12.5l4.5 4.5L19 7.5"
            stroke={theme.colors.onAccentFill}
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            strokeDasharray="30"
            animatedProps={pathProps}
          />
        </Svg>
      </View>
    </View>
  );
}

/**
 * "Esame aggiunto": the saved thing's preview, a primary "Fatto" (or `primaryLabel`, when what comes next is
 * not optional) and one follow-up.
 */
export function DoneScreen({
  title,
  description,
  preview,
  onDone,
  primaryLabel = ADD.done,
  secondaryLabel,
  onSecondary,
}: {
  title: string;
  description: string;
  preview: PreviewModel;
  onDone: () => void;
  primaryLabel?: string;
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={{
        flex: 1,
        paddingHorizontal: 20,
        paddingBottom: 20 + insets.bottom,
      }}
    >
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          gap: 12,
        }}
      >
        <DoneMark />
        <Text
          accessibilityRole="header"
          style={{
            ...theme.typeV2.sceneTitle,
            color: theme.colors.text,
            textAlign: "center",
          }}
        >
          {title}
        </Text>
        <Text
          style={{
            ...theme.typeV2.body,
            color: theme.colors.textMuted,
            textAlign: "center",
            maxWidth: 280,
          }}
        >
          {description}
        </Text>
        <FadeIn delay={200} style={{ alignSelf: "stretch", marginTop: 14 }}>
          <PreviewCard model={preview} />
        </FadeIn>
      </View>
      <View style={{ gap: 4 }}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={primaryLabel}
          onPress={onDone}
          style={{
            minHeight: 56,
            borderRadius: theme.radius.pill,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: theme.colors.accentFill,
            boxShadow: theme.elevation.primary,
          }}
        >
          <Text
            style={{ ...theme.typeV2.button, color: theme.colors.onAccentFill }}
          >
            {primaryLabel}
          </Text>
        </PressableScale>
        {secondaryLabel && onSecondary ? (
          <Pressable
            accessibilityRole="button"
            onPress={onSecondary}
            style={{
              minHeight: 48,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              style={{
                ...theme.typeV2.body,
                fontFamily: theme.fontFamily.semibold,
                color: theme.colors.accent,
              }}
            >
              {secondaryLabel}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

// --- "Can't start here yet" --------------------------------------------------

type ChainNode = { icon: AddIconName; title: string; sub: string };

/**
 * Course → Esami → Argomenti, with the step the user is missing lit up.
 * Used by "Aggiungi esame" with no course and "Aggiungi argomento" with no
 * exam: the board shows where in the chain you are rather than a dead end.
 */
export function ChainScene({
  nodes,
  activeIndex,
  heading,
  text,
}: {
  nodes: ChainNode[];
  activeIndex: number;
  heading: string;
  text: string;
}) {
  const theme = useTheme();
  const dotColor = theme.colors.border;

  return (
    <>
      <View>
        {nodes.map((node, i) => {
          const active = i === activeIndex;
          return (
            <View key={node.title}>
              {i > 0 ? (
                <View
                  style={{
                    marginLeft: 35,
                    height: 18,
                    width: 4,
                    justifyContent: "space-evenly",
                  }}
                >
                  {[0, 1, 2].map((dot) => (
                    <View
                      key={dot}
                      style={{
                        width: 3,
                        height: 3,
                        borderRadius: 2,
                        backgroundColor: dotColor,
                      }}
                    />
                  ))}
                </View>
              ) : null}
              <FadeIn delay={80 + i * 70}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 14,
                    borderRadius: theme.radius.card,
                    paddingVertical: 14,
                    paddingHorizontal: theme.spacing.lg,
                    backgroundColor: active
                      ? theme.colors.accentMuted
                      : "transparent",
                    borderWidth: 1,
                    borderStyle: active ? "solid" : "dashed",
                    borderColor: active
                      ? theme.colors.accent
                      : theme.colors.border,
                    opacity: active ? 1 : 0.7,
                  }}
                >
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: theme.radius.base,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: active
                        ? theme.colors.accentMuted
                        : theme.colors.muted,
                    }}
                  >
                    <AddIcon
                      name={node.icon}
                      color={
                        active ? theme.colors.accent : theme.colors.textSubtle
                      }
                    />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text
                      style={{
                        ...theme.typeV2.choiceTitle,
                        color: theme.colors.text,
                      }}
                    >
                      {node.title}
                    </Text>
                    <Text
                      style={{
                        ...theme.typeV2.footnote,
                        color: theme.colors.textSubtle,
                      }}
                    >
                      {node.sub}
                    </Text>
                  </View>
                  {active ? (
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 6,
                        height: 26,
                        paddingHorizontal: 10,
                        borderRadius: theme.radius.pill,
                        backgroundColor: theme.colors.accentFill,
                      }}
                    >
                      <Breathe
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: 3,
                          backgroundColor: theme.colors.onAccentFill,
                        }}
                      />
                      <Text
                        style={{
                          ...theme.typeV2.metaLabel,
                          fontFamily: theme.fontFamily.semibold,
                          color: theme.colors.onAccentFill,
                        }}
                      >
                        {ADD.chain.here}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </FadeIn>
            </View>
          );
        })}
      </View>
      <FadeIn delay={200} style={{ gap: 6 }}>
        <Text
          accessibilityRole="header"
          style={{ ...theme.typeV2.cardTitle, color: theme.colors.text }}
        >
          {heading}
        </Text>
        <Text style={{ ...theme.typeV2.body, color: theme.colors.textMuted }}>
          {text}
        </Text>
      </FadeIn>
    </>
  );
}
