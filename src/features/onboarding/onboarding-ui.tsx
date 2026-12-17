import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';
import type { ISODate } from '@/types';
import { WEEKDAY_LABELS, fromISODate } from '@/utils/date';

/**
 * Small building blocks shared by the onboarding steps. They exist because the
 * boards draw onboarding's inputs and chips differently from the rest of the
 * app (label inside a 60 pt box, 44 pt pill chips, outlined add buttons), and
 * `components/ui` is shared with screens that must not change.
 */

/** The boards' side gutter: 20 pt, which the spacing scale has no step for. */

/** "sab 17 ott" — the boards' compact date. */
const MONTHS_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

export function formatShortDate(value: ISODate): string {
  const date = fromISODate(value);
  if (!date) return value;
  return `${WEEKDAY_LABELS[date.getDay() as keyof typeof WEEKDAY_LABELS].toLowerCase()} ${date.getDate()} ${
    MONTHS_SHORT[date.getMonth()]
  }`;
}

// ---------------------------------------------------------------------------
// Glyphs: the boards' own 24x24 line icons (the shared `Icon` set draws a few
// of them differently, e.g. the plan and exam glyphs).
// ---------------------------------------------------------------------------

const GLYPHS = {
  doc: [
    'M7 3.5h10a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z',
    'M9 8.5h6M9 12.5h6M9 16.5h3',
  ],
  clock: ['M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17Z', 'M12 7.5V12l3 2'],
  calendar: [
    'M6.5 5h11a3 3 0 0 1 3 3v9.5a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Z',
    'M3.5 10h17M8 3v4M16 3v4',
  ],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  progress: ['M5 20V12M12 20V5M19 20v-5'],
  plan: ['M4 6.5h9M4 12h6M4 17.5h9', 'M16 15l2 2 4-4.5'],
  plus: ['M12 5v14M5 12h14'],
  close: ['M6 6l12 12M18 6L6 18'],
  alert: ['M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18Z', 'M12 7.5v5.5M12 16.5v.1'],
  expand: ['M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7'],
  sliders: [
    'M4 7h9M17 7h3M4 17h3M11 17h9',
    'M15 5a2 2 0 1 0 0 4a2 2 0 1 0 0-4Z',
    'M9 15a2 2 0 1 0 0 4a2 2 0 1 0 0-4Z',
  ],
} as const;

export type GlyphName = keyof typeof GLYPHS;

export function Glyph({
  name,
  size = 22,
  color,
  strokeWidth = 1.9,
}: {
  name: GlyphName;
  size?: number;
  color: string;
  strokeWidth?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {GLYPHS[name].map((d) => (
        <Path
          key={d}
          d={d}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      ))}
    </Svg>
  );
}

// ---------------------------------------------------------------------------
// Motion helpers
// ---------------------------------------------------------------------------

/**
 * One-shot entrance for small pieces that appear on interaction (a hint, a
 * count badge, an answer's words). `FadeIn` is for screen sections and
 * replays on focus; nesting it inside a section would add the entrances up,
 * so these pieces get their own mount-time animation instead.
 */
export function Appear({
  children,
  y = 0,
  scale = 1,
  duration,
  delay = 0,
  origin,
  style,
}: {
  children: ReactNode;
  /** Starting offset in pt (positive = from below). */
  y?: number;
  /** Starting scale. */
  scale?: number;
  duration?: number;
  delay?: number;
  origin?: 'left top';
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(
      withDelay(
        delay,
        withTiming(1, {
          duration: reducedMotion ? theme.motion.duration.reduced : (duration ?? theme.motion.duration.menu),
          easing: theme.motion.easing.press,
        }),
      ),
    );
    // Runs once at mount of this dedicated component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const animatedStyle = useAnimatedStyle(() => {
    const remaining = reducedMotion ? 0 : 1 - progress.value;
    return {
      opacity: progress.value,
      transform: [{ translateY: y * remaining }, { scale: 1 - (1 - scale) * remaining }],
    };
  });

  return (
    <Animated.View style={[origin ? { transformOrigin: origin } : null, style, animatedStyle]}>
      {children}
    </Animated.View>
  );
}

/** Horizontal shake of a field with an error: the boards' 340 ms keyframes. */
export function useShake() {
  const reducedMotion = useReducedMotion();
  const x = useSharedValue(0);

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  // Called from submit handlers only, never from an effect.
  const run = () => {
    if (reducedMotion) return;
    const step = 34;
    const move = (to: number) => withTiming(to, { duration: step });
    x.set(
      withSequence(
        move(-1),
        move(2),
        move(-4),
        move(4),
        move(-4),
        move(4),
        move(-4),
        move(2),
        move(-1),
        move(0),
      ),
    );
  };

  return { style, run };
}

// ---------------------------------------------------------------------------
// Layout pieces
// ---------------------------------------------------------------------------

export function SectionLabel({ children }: { children: string }) {
  const theme = useTheme();
  return (
    <Text
      style={{
        ...theme.typeV2.sectionLabel,
        fontFamily: theme.fontFamily.semibold,
        color: theme.colors.textSubtle,
        textTransform: 'uppercase',
      }}>
      {children}
    </Text>
  );
}

/** The white rounded card that holds an editor's fields and rows. */
export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: theme.colors.card,
          borderWidth: theme.borderWidth.hairline,
          borderColor: theme.colors.border,
          borderRadius: theme.radius.menu,
          boxShadow: theme.elevation.card,
          padding: theme.spacing.lg,
          gap: 14,
        },
        style,
      ]}>
      {children}
    </View>
  );
}

/** Section title with the count badge that pops in the first time there is something to count. */
export function CountedTitle({ title, count }: { title: string; count: number }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
      <View style={{ flex: 1 }}>
        <SectionLabel>{title}</SectionLabel>
      </View>
      {count > 0 ? (
        // No `key={count}`: the board pops the badge only when it first appears, not on every change.
        <Appear scale={0.9} duration={360}>
          <View
            style={{
              minWidth: 22,
              height: 22,
              paddingHorizontal: 7,
              borderRadius: theme.radius.pill,
              backgroundColor: theme.colors.accentMuted,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text
              style={{
                ...theme.typeV2.metaLabel,
                fontFamily: theme.fontFamily.bold,
                color: theme.colors.accent,
              }}>
              {count}
            </Text>
          </View>
        </Appear>
      ) : null}
    </View>
  );
}

/**
 * `tight` pulls the line 6 pt up towards the field above it, as the boards do for a field's
 * own error (a date error sits in its group's gap instead, so it stays off).
 */
export function ErrorLine({ message, tight = false }: { message: string; tight?: boolean }) {
  const theme = useTheme();
  return (
    <Appear y={-6} duration={260} style={tight ? { marginTop: -6 } : undefined}>
      <View accessibilityRole="alert" style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Glyph name="alert" size={15} color={theme.colors.warm} strokeWidth={2} />
        <Text
          style={{
            ...theme.typeV2.eyebrow,
            // The boards' error is regular weight; `eyebrow` is the 13/16 medium.
            fontFamily: theme.fontFamily.regular,
            color: theme.colors.warm,
            flex: 1,
          }}>
          {message}
        </Text>
      </View>
    </Appear>
  );
}

// ---------------------------------------------------------------------------
// Controls
// ---------------------------------------------------------------------------

export type FloatingFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  hasError?: boolean;
  shakeStyle?: React.ComponentProps<typeof Animated.View>['style'];
  /** Right padding of the value, for a trailing control laid over the field. Default 16. */
  trailingInset?: number;
};

/** The boards' field: a 60 pt box with the label inside it, above the value. */
export function FloatingField({
  label,
  hasError = false,
  shakeStyle,
  trailingInset = 16,
  onFocus,
  onBlur,
  ...rest
}: FloatingFieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<TextInput>(null);

  return (
    <Animated.View style={shakeStyle}>
      <Pressable
        accessible={false}
        onPress={() => inputRef.current?.focus()}
        style={{
          height: 60,
          borderRadius: theme.radius.md,
          borderWidth: theme.borderWidth.hairline,
          borderColor: hasError ? theme.colors.warm : focused ? theme.colors.accent : theme.colors.border,
          backgroundColor: theme.colors.card,
          // [Inference] No 0.14 accent token exists: the focus ring uses accentMuted (0.10).
          boxShadow: hasError
            ? `0 0 0 3px ${theme.colors.warmMuted}`
            : focused
              ? `0 0 0 3px ${theme.colors.accentMuted}`
              : undefined,
        }}>
        <Text
          style={{
            ...theme.typeV2.metaLabel,
            fontFamily: theme.fontFamily.semibold,
            color: theme.colors.textMuted,
            position: 'absolute',
            left: 16,
            top: 9,
          }}>
          {label}
        </Text>
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          placeholderTextColor={theme.colors.textSubtle}
          selectionColor={theme.colors.accent}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: 40,
            paddingLeft: 16,
            paddingRight: trailingInset,
            paddingBottom: 4,
            paddingTop: 0,
            fontFamily: theme.fontFamily.regular,
            fontSize: 17,
            color: theme.colors.text,
          }}
          {...rest}
        />
      </Pressable>
    </Animated.View>
  );
}

/** 44 pt (or 40 pt `compact`) pill choice. Selected: filled accent with a soft lift. */
export function PillChip({
  label,
  selected,
  onPress,
  compact = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  compact?: boolean;
}) {
  const theme = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        height: compact ? 40 : 44,
        paddingHorizontal: compact ? 16 : 18,
        borderRadius: theme.radius.pill,
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.sm,
        backgroundColor: selected ? theme.colors.accentFill : theme.colors.card,
        borderWidth: theme.borderWidth.hairline,
        borderColor: selected ? theme.colors.accentFill : theme.colors.border,
        boxShadow: selected && !compact ? theme.elevation.primary : undefined,
      }}>
      <Text
        style={{
          ...(compact ? theme.typeV2.bodySmall : theme.typeV2.bodyCompact),
          fontFamily: theme.fontFamily.semibold,
          color: selected ? theme.colors.onAccentFill : theme.colors.text,
        }}>
        {label}
      </Text>
    </PressableScale>
  );
}

/** Accent-outlined "Aggiungi …" button inside an editor card. */
export function OutlineAddButton({
  label,
  onPress,
  dimmed = false,
}: {
  label: string;
  onPress: () => void;
  dimmed?: boolean;
}) {
  const theme = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: dimmed }}
      onPress={onPress}
      style={{
        minHeight: 48,
        borderRadius: theme.radius.pill,
        borderWidth: theme.borderWidth.medium,
        borderColor: theme.colors.accent,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.spacing.sm,
        opacity: dimmed ? 0.45 : 1,
      }}>
      <Glyph name="plus" size={18} color={theme.colors.accent} strokeWidth={2.2} />
      <Text
        style={{
          ...theme.typeV2.bodyCompact,
          fontFamily: theme.fontFamily.semibold,
          color: theme.colors.accent,
        }}>
        {label}
      </Text>
    </PressableScale>
  );
}

/** A saved course / exam / deadline, with its 36 pt remove button. No colour dot: colour is reserved for state. */
export function EditorRow({
  title,
  subtitle,
  onRemove,
}: {
  title: string;
  subtitle?: string;
  onRemove: () => void;
}) {
  const theme = useTheme();
  return (
    <Appear y={-6} duration={300}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.md,
          paddingTop: theme.spacing.md,
          borderTopWidth: theme.borderWidth.hairline,
          borderTopColor: theme.colors.border,
        }}>
        <View style={{ flex: 1, gap: 1 }}>
          <Text numberOfLines={1} style={{ ...theme.typeV2.choiceTitle, color: theme.colors.text }}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={{ ...theme.typeV2.footnote, color: theme.colors.textSubtle }}>{subtitle}</Text>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Rimuovi ${title}`}
          hitSlop={4}
          onPress={onRemove}
          style={{
            width: 36,
            height: 36,
            borderRadius: theme.radius.pill,
            backgroundColor: theme.colors.muted,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Glyph name="close" size={16} color={theme.colors.textSubtle} strokeWidth={2} />
        </Pressable>
      </View>
    </Appear>
  );
}
