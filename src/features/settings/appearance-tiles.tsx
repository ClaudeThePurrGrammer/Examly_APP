import { View, type GestureResponderEvent } from "react-native";
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

import { Icon } from "@/components/ui/icon";
import { PressableScale } from "@/components/ui/pressable-scale";
import { Text } from "@/components/ui/text";
import { useReducedMotion } from "@/components/ui/use-reduced-motion";
import {
  useTheme,
  type ThemeChangeOrigin,
  type ThemeMode,
} from "@/hooks/use-theme";

const MODES: { value: ThemeMode; label: string; footer: string }[] = [
  {
    value: "light",
    label: "Chiaro",
    footer: "Tema chiaro fisso, indipendentemente dal dispositivo.",
  },
  {
    value: "dark",
    label: "Scuro",
    footer: "Tema scuro fisso, indipendentemente dal dispositivo.",
  },
  {
    value: "system",
    label: "Automatico",
    footer:
      "Segue il tema del dispositivo e cambia da solo quando lo cambi tu.",
  },
];

export type AppearanceTilesProps = {
  value: ThemeMode;
  /** `origin` is where the tile was touched: the theme change spreads from that point. */
  onChange: (mode: ThemeMode, origin: ThemeChangeOrigin) => void;
};

/**
 * Chiaro / Scuro / Automatico as three tiles with a mini preview each
 * (Impostazioni board). Replaces the segmented control of the old screen.
 */
export function AppearanceTiles({ value, onChange }: AppearanceTilesProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const footerOpacity = useSharedValue(1);
  const footer = MODES.find((mode) => mode.value === value)?.footer ?? "";

  const pick = (mode: ThemeMode, event: GestureResponderEvent) => {
    if (mode === value) return;
    // Same page-space point the segmented control reports, so the reveal starts under the finger.
    onChange(mode, { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY });
    // The new line is already in place; it dips out and back in so the swap isn't a hard cut.
    if (reducedMotion) return;
    footerOpacity.set(0);
    footerOpacity.set(
      withDelay(
        120,
        withTiming(1, { duration: 160, easing: theme.motion.easing.out }),
      ),
    );
  };

  const footerStyle = useAnimatedStyle(() => ({
    opacity: footerOpacity.value,
  }));

  return (
    <View style={{ gap: theme.spacing.sm }}>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Aspetto"
        style={{ flexDirection: "row", gap: 10 }}
      >
        {MODES.map((mode) => (
          <ModeTile
            key={mode.value}
            label={mode.label}
            mode={mode.value}
            selected={mode.value === value}
            onPress={(event) => pick(mode.value, event)}
          />
        ))}
      </View>
      <Animated.Text
        style={[
          {
            fontFamily: theme.fontFamily.regular,
            fontSize: 12,
            lineHeight: 17,
            color: theme.colors.textSubtle,
            paddingHorizontal: 4,
          },
          footerStyle,
        ]}
      >
        {footer}
      </Animated.Text>
    </View>
  );
}

function ModeTile({
  label,
  mode,
  selected,
  onPress,
}: {
  label: string;
  mode: ThemeMode;
  selected: boolean;
  onPress: (event: GestureResponderEvent) => void;
}) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const preview = theme.themePreview;
  const { easing } = theme.motion;

  // Derived from the prop so the first frame is already right and a change
  // animates without any effect writing a shared value.
  const progress = useDerivedValue(() =>
    withTiming(selected ? 1 : 0, {
      duration: reducedMotion ? 0 : 200,
      easing: easing.out,
    }),
  );
  const borderStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(
      progress.value,
      [0, 1],
      [theme.colors.border, theme.colors.accent],
    ),
  }));
  const checkStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: interpolate(progress.value, [0, 1], [0.7, 1]) }],
  }));

  const line =
    mode === "dark"
      ? preview.dark.line
      : mode === "light"
        ? preview.light.line
        : preview.autoHalves.line;

  return (
    // `PressableScale` puts `style` on its inner animated view, not on the Pressable that is
    // the row's child, so `flex: 1` there never reached the row: each tile sized to its own
    // label and "Automatico" came out twice as wide. The wrapper is the row's child, and
    // flexBasis 0 makes the three columns equal whatever their content.
    <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }}>
      <PressableScale
        accessibilityRole="radio"
        accessibilityLabel={label}
        accessibilityState={{ selected, checked: selected }}
        onPress={onPress}
      >
        <Animated.View
          style={[
            {
              padding: 8,
              paddingBottom: 12,
              gap: 10,
              borderRadius: theme.radius.card,
              borderWidth: theme.borderWidth.medium,
              backgroundColor: theme.colors.card,
              boxShadow: selected ? preview.shadowOn : preview.shadowOff,
            },
            borderStyle,
          ]}
        >
          <View
            style={{
              height: 64,
              borderRadius: 13,
              overflow: "hidden",
              borderWidth: theme.borderWidth.hairline,
              borderColor: preview.border,
              flexDirection: "row",
              // The two-tone preview is a split, the others a single paper.
              backgroundColor:
                mode === "dark" ? preview.dark.paper : preview.light.paper,
            }}
          >
            {mode === "system" ? (
              <View
                style={{
                  flex: 1,
                  backgroundColor: preview.autoHalves.right,
                  marginLeft: "50%",
                }}
              />
            ) : null}
            <View
              style={{
                position: "absolute",
                left: 9,
                top: 10,
                width: 26,
                height: 6,
                borderRadius: 3,
                backgroundColor: preview.bar,
              }}
            />
            <View
              style={{
                position: "absolute",
                left: 9,
                top: 24,
                width: 42,
                height: 5,
                borderRadius: 3,
                backgroundColor: line,
              }}
            />
            <View
              style={{
                position: "absolute",
                left: 9,
                top: 35,
                width: 32,
                height: 5,
                borderRadius: 3,
                backgroundColor: line,
              }}
            />
            <Animated.View
              style={[
                {
                  position: "absolute",
                  right: 6,
                  bottom: 6,
                  width: 18,
                  height: 18,
                  borderRadius: theme.radius.pill,
                  backgroundColor: theme.colors.accent,
                  alignItems: "center",
                  justifyContent: "center",
                },
                checkStyle,
              ]}
            >
              <Icon
                name="check"
                size={11}
                strokeWidth={3}
                color={theme.colors.onAccentFill}
              />
            </Animated.View>
          </View>
          <Text
            // A third of a phone's width is tight for "Automatico": it shrinks a little
            // instead of wrapping or widening its column.
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            style={{
              ...theme.typeV2.rowTitle,
              letterSpacing: 0,
              textAlign: "center",
              color: selected ? theme.colors.accent : theme.colors.textMuted,
            }}
          >
            {label}
          </Text>
        </Animated.View>
      </PressableScale>
    </View>
  );
}
