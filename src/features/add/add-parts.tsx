import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { DateField } from '@/components/ui/date-field';
import { FadeIn } from '@/components/ui/fade-in';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import type { PreviewModel, PreviewTone } from '@/features/add/add-logic';
import {
  Appear,
  ErrorLine,
  FloatingField,
  PillChip,
  SectionLabel,
  type FloatingFieldProps,
} from '@/features/onboarding/onboarding-ui';
import { useTheme } from '@/hooks/use-theme';
import type { ISODate } from '@/types';

/**
 * Pieces of the "Aggiungi …" sheets that more than one screen draws. The
 * field, the chips and the error line are the onboarding's own components,
 * imported rather than copied — the boards draw them identically.
 */

// The boards' own 24x24 line icons; the shared `Icon` set has no flag, no
// calendar-plus and draws the exam glyph differently.
const PATHS = {
  exam: [
    'M8 3.5h8a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-11a3 3 0 0 1 3-3Z',
    'M9 8.5h6M9 12.5h6M9 16.5h3',
  ],
  course: [
    'M5 4.5h10.5A3.5 3.5 0 0 1 19 8v11.5H8.5A3.5 3.5 0 0 1 5 16V4.5Z',
    'M5 16a3.5 3.5 0 0 1 3.5-3.5H19',
  ],
  topic: ['M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9Z', 'M18.5 16.5v4M16.5 18.5h4'],
  reminder: ['M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17Z', 'M12 7.5V12l3 2'],
  event: [
    'M6.5 5h11a3 3 0 0 1 3 3v9.5a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Z',
    'M3.5 10h17M8 3v4M16 3v4M12 13v4M10 15h4',
  ],
  flag: ['M6 21V4', 'M6 5h11l-2.5 4 2.5 4H6'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
} as const;

export type AddIconName = keyof typeof PATHS;

export function AddIcon({
  name,
  size = 22,
  color,
  strokeWidth = 1.9,
}: {
  name: AddIconName;
  size?: number;
  color: string;
  strokeWidth?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {PATHS[name].map((d) => (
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

// --- Header badge ------------------------------------------------------------

const RING_SIZE = 52;
const RING_STROKE = 4;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * The board's 52 pt ring (r 24, stroke 4). `ProgressRing` always draws from 0
 * at mount; the "Modifica" boards open with the ring already closed and only
 * animate on changes, so this one starts at its first value.
 */
function RingStroke({ value }: { value: number }) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const clamped = Math.min(1, Math.max(0, value));
  const progress = useSharedValue(clamped);

  useEffect(() => {
    progress.set(withTiming(clamped, { duration: reducedMotion ? 0 : 520, easing: theme.motion.easing.out }));
  }, [clamped, progress, reducedMotion, theme.motion.easing.out]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: RING_LENGTH * (1 - progress.value),
  }));

  const center = RING_SIZE / 2;
  return (
    <Svg width={RING_SIZE} height={RING_SIZE} style={{ position: 'absolute' }}>
      <Circle
        cx={center}
        cy={center}
        r={RING_RADIUS}
        stroke={theme.colors.border}
        strokeWidth={RING_STROKE}
        fill="none"
      />
      <AnimatedCircle
        cx={center}
        cy={center}
        r={RING_RADIUS}
        stroke={theme.colors.accent}
        strokeWidth={RING_STROKE}
        fill="none"
        strokeDasharray={`${RING_LENGTH} ${RING_LENGTH}`}
        animatedProps={animatedProps}
        strokeLinecap="round"
        rotation={-90}
        originX={center}
        originY={center}
      />
    </Svg>
  );
}

/** The 56 pt slot holding the 52 pt ring: a glyph while incomplete, a filled check once every requirement is met. */
export function AddRing({ value, icon, complete }: { value: number; icon: AddIconName; complete: boolean }) {
  const theme = useTheme();
  return (
    // The ring is decoration for the helper line below, which already says
    // what is missing; a bare, unlabelled progressbar would only add noise.
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: 56, height: 56, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: RING_SIZE, height: RING_SIZE, alignItems: 'center', justifyContent: 'center' }}>
        <RingStroke value={value} />
        {complete ? (
          <Appear key="done" scale={0.9} duration={360}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: theme.radius.pill,
                backgroundColor: theme.colors.accentFill,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <AddIcon name="check" size={16} color={theme.colors.onAccentFill} strokeWidth={2.4} />
            </View>
          </Appear>
        ) : (
          <AddIcon name={icon} color={theme.colors.accent} />
        )}
      </View>
    </View>
  );
}

/** The flat grey disc the "can't start here yet" scenes use instead of a ring. */
export function AddDisc({ icon }: { icon: AddIconName }) {
  const theme = useTheme();
  return (
    <View
      style={{
        width: 56,
        height: 56,
        borderRadius: theme.radius.pill,
        backgroundColor: theme.colors.muted,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <AddIcon name={icon} color={theme.colors.textSubtle} />
    </View>
  );
}

// --- Preview -----------------------------------------------------------------

function toneColors(theme: ReturnType<typeof useTheme>, tone: PreviewTone) {
  if (tone === 'accent') return { bg: theme.colors.accentMuted, fg: theme.colors.accent };
  if (tone === 'warm') return { bg: theme.colors.warmMuted, fg: theme.colors.warm };
  return { bg: theme.colors.muted, fg: theme.colors.textSubtle };
}

/** The live preview: the row the new thing will become, filling in as the form does. */
export function PreviewCard({ model }: { model: PreviewModel }) {
  const theme = useTheme();
  const tile = toneColors(theme, model.tone);
  const pill = toneColors(theme, model.pillTone);

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        backgroundColor: theme.colors.card,
        borderWidth: theme.borderWidth.hairline,
        borderColor: theme.colors.border,
        borderRadius: theme.radius.card,
        boxShadow: theme.elevation.card,
        paddingVertical: 14,
        paddingHorizontal: theme.spacing.lg,
      }}>
      <View
        style={{
          width: 52,
          height: 52,
          borderRadius: theme.radius.base,
          backgroundColor: tile.bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Text
          style={{
            ...theme.typeV2.dateDay,
            fontSize: 19,
            lineHeight: 21,
            color: tile.fg,
            fontVariant: ['tabular-nums'],
          }}>
          {model.tileMain}
        </Text>
        {model.tileSub ? (
          <Text style={{ ...theme.typeV2.dateMonth, color: tile.fg }}>{model.tileSub}</Text>
        ) : null}
      </View>

      <View style={{ flex: 1, gap: 2 }}>
        <Text
          numberOfLines={1}
          style={{
            ...theme.typeV2.button,
            fontSize: 17,
            lineHeight: 22,
            letterSpacing: -0.17,
            color: model.placeholder ? theme.colors.textSubtle : theme.colors.text,
          }}>
          {model.title}
        </Text>
        {model.sub ? (
          <Text numberOfLines={1} style={{ ...theme.typeV2.footnote, color: theme.colors.textSubtle }}>
            {model.sub}
          </Text>
        ) : null}
      </View>

      {model.pill ? (
        <View
          style={{
            height: 28,
            paddingHorizontal: 12,
            borderRadius: theme.radius.pill,
            backgroundColor: pill.bg,
            justifyContent: 'center',
          }}>
          <Text
            style={{
              ...theme.typeV2.footnote,
              fontFamily: theme.fontFamily.semibold,
              color: model.pillTone === 'neutral' ? theme.colors.textMuted : pill.fg,
            }}>
            {model.pill}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** The preview in its slot of the entrance cascade (the boards' `st2`, 200 ms). */
export function PreviewSlot({ model }: { model: PreviewModel }) {
  return (
    <FadeIn delay={200}>
      <PreviewCard model={model} />
    </FadeIn>
  );
}

// --- Fields ------------------------------------------------------------------

/**
 * The check badge: opacity 200 ms and a .8 to 1 scale in 260 ms, both ways, as
 * the boards' `okp`. It stays mounted so it can leave, and starts in its
 * current state so a pre-filled edit form does not pop it in.
 */
function CheckBadge({ visible }: { visible: boolean }) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(visible ? 1 : 0);
  const scale = useSharedValue(visible ? 1 : 0.8);

  useEffect(() => {
    const easing = theme.motion.easing.press;
    opacity.set(withTiming(visible ? 1 : 0, { duration: reducedMotion ? 0 : 200, easing }));
    scale.set(withTiming(visible ? 1 : 0.8, { duration: reducedMotion ? 0 : 260, easing }));
  }, [visible, opacity, scale, reducedMotion, theme.motion.easing.press]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View
      style={[{ position: 'absolute', right: 14, top: 17, pointerEvents: 'none' }, animatedStyle]}>
      <View
        style={{
          width: 26,
          height: 26,
          borderRadius: theme.radius.pill,
          backgroundColor: theme.colors.accentFill,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <AddIcon name="check" size={16} color={theme.colors.onAccentFill} strokeWidth={2.4} />
      </View>
    </Animated.View>
  );
}

/** Floating-label text field with the board's check badge, shown once there is a value. */
export function NameField({
  hasValue,
  ...props
}: FloatingFieldProps & {
  hasValue: boolean;
}) {
  return (
    <View>
      {/* 48 on the right: the badge sits in the last 40 pt, the text must not run under it. */}
      <FloatingField
        autoCapitalize="sentences"
        autoCorrect={false}
        returnKeyType="done"
        trailingInset={48}
        {...props}
      />
      <CheckBadge visible={hasValue} />
    </View>
  );
}

/** An error line that tucks up under the field above it (the board's -10 margin against a 20 gap). */
export function TuckedError({ message }: { message: string }) {
  return (
    <View style={{ marginTop: -10 }}>
      <ErrorLine message={message} />
    </View>
  );
}

/** Midnight today — nothing in these sheets is dated in the past. */
function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/**
 * The one date control (`DateField`) plus the board's warm error line. The
 * line is drawn here, not through the field's own `error`, because that one
 * is the danger red of a form and the boards use the warm family for "you
 * forgot something".
 */
export function DateBlock({
  value,
  onChange,
  error,
  accessibilityLabel,
  allowPast = false,
}: {
  value: ISODate | null;
  onChange: (value: ISODate) => void;
  error?: string | null;
  accessibilityLabel: string;
  /** Editing keeps a date already in the past: a minimum would make the picker clamp it. */
  allowPast?: boolean;
}) {
  return (
    <View style={{ gap: 10 }}>
      <DateField
        label="Data"
        value={value}
        onChange={onChange}
        minimumDate={allowPast ? undefined : startOfToday()}
        accessibilityLabel={accessibilityLabel}
      />
      {error ? <ErrorLine message={error} /> : null}
    </View>
  );
}

/** Label plus a wrap of 44 pt pill chips. Without per-course colour the chips carry no dot. */
export function ChoiceChips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T | null;
  /** Called for every tap, including on the selected chip — an optional choice toggles itself off. */
  onChange: (value: T) => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ gap: 10 }}>
      <SectionLabel>{label}</SectionLabel>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
        {options.map((option) => (
          <PillChip
            key={option.value}
            label={option.label}
            selected={value === option.value}
            onPress={() => onChange(option.value)}
          />
        ))}
      </View>
    </View>
  );
}

/** A flat field group: the section is one `FadeIn`, never nested in another. */
export function Section({ children, delay = 260 }: { children: ReactNode; delay?: number }) {
  const theme = useTheme();
  return (
    // 20 between the name, the date and the course: the boards' column gap,
    // which the 4-based scale only has as `gutter`.
    <FadeIn delay={delay} style={{ gap: theme.spacing.gutter }}>
      {children}
    </FadeIn>
  );
}

// --- Kind tabs ---------------------------------------------------------------

/** A tab's label, its colour easing over 200 ms (the boards' `seg`) while the thumb slides. */
function TabLabel({ label, selected }: { label: string; selected: boolean }) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const on = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    on.set(
      withTiming(selected ? 1 : 0, { duration: reducedMotion ? 0 : 200, easing: theme.motion.easing.press }),
    );
  }, [selected, on, reducedMotion, theme.motion.easing.press]);

  const animatedStyle = useAnimatedStyle(() => ({
    color: interpolateColor(on.value, [0, 1], [theme.colors.textSubtle, theme.colors.text]),
  }));

  return (
    <Animated.Text
      style={[
        { ...theme.typeV2.body, lineHeight: 20, fontFamily: theme.fontFamily.semibold },
        animatedStyle,
      ]}>
      {label}
    </Animated.Text>
  );
}

/** Three-way tab with a white thumb that slides under the label (the calendar sheet's kind picker). */
export function KindTabs<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
}) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const index = useSharedValue(
    Math.max(
      0,
      options.findIndex((option) => option.value === value),
    ),
  );
  const [inner, setInner] = useState(0);
  const thumbWidth = inner / options.length;

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: index.value * thumbWidth }],
  }));

  const select = (next: T, position: number) => {
    if (next === value) return;
    index.set(
      withTiming(position, {
        duration: reducedMotion ? 0 : 380,
        easing: theme.motion.easing.drawer,
      }),
    );
    onChange(next);
  };

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      onLayout={(event: LayoutChangeEvent) => setInner(event.nativeEvent.layout.width - 8)}
      style={{
        height: 48,
        padding: 4,
        borderRadius: theme.radius.md,
        backgroundColor: theme.colors.muted,
        flexDirection: 'row',
      }}>
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: 4,
            top: 4,
            bottom: 4,
            width: thumbWidth,
            borderRadius: 12,
            backgroundColor: theme.colors.card,
            boxShadow: theme.elevation.card,
          },
          thumbStyle,
        ]}
      />
      {options.map((option, position) => (
        <Pressable
          key={option.value}
          accessibilityRole="tab"
          accessibilityState={{ selected: option.value === value }}
          onPress={() => select(option.value, position)}
          style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <TabLabel label={option.label} selected={option.value === value} />
        </Pressable>
      ))}
    </View>
  );
}
