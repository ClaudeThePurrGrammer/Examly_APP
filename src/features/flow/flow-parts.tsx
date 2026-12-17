import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { AureyMark } from '@/components/ui/aurey-mark';
import { Icon, type IconName } from '@/components/ui/icon';
import { TactilePressable } from '@/components/ui/tactile';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

/**
 * Aurey asks, in a speech bubble: the prompt that opens a step, as the mascot does in Duolingo's lessons.
 * The text is the step's heading.
 */
export function AureyPrompt({ children, thinking = false }: { children: string; thinking?: boolean }) {
  const theme = useTheme();
  const border = theme.tactile.tileEdge;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <AureyMark size={56} thinking={thinking} decorative />
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          paddingVertical: 14,
          paddingHorizontal: 16,
          borderRadius: theme.radius.md,
          borderWidth: theme.borderWidth.thick,
          borderColor: border,
          backgroundColor: theme.colors.card,
        }}>
        <Text accessibilityRole="header" style={{ ...theme.typeV2.sheetTitle, color: theme.colors.text }}>
          {children}
        </Text>
        <View
          style={{
            position: 'absolute',
            left: -8,
            top: '50%',
            marginTop: -7,
            width: 12,
            height: 12,
            backgroundColor: theme.colors.card,
            borderLeftWidth: theme.borderWidth.thick,
            borderBottomWidth: theme.borderWidth.thick,
            borderColor: border,
            transform: [{ rotate: '45deg' }],
          }}
        />
      </View>
    </View>
  );
}

export type ChoiceTileProps = {
  icon: IconName;
  label: string;
  hint: string;
  selected?: boolean;
  disabled?: boolean;
  onPress: () => void;
};

/** A full-width choice with a ledge: icon, name, one line on what it takes. It sinks under the finger. */
export function ChoiceTile({
  icon,
  label,
  hint,
  selected = false,
  disabled = false,
  onPress,
}: ChoiceTileProps) {
  const theme = useTheme();

  return (
    <TactilePressable
      tone={selected ? 'selected' : 'tile'}
      disabled={disabled}
      onPress={onPress}
      accessibilityLabel={`${label}. ${hint}`}
      accessibilityState={{ selected, disabled }}
      style={{ alignSelf: 'stretch' }}
      faceStyle={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        paddingVertical: 14,
        paddingHorizontal: 16,
      }}>
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: theme.radius.dateBox,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.colors.accentMuted,
        }}>
        <Icon name={icon} size={22} color={theme.colors.accent} strokeWidth={2} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={{ ...theme.typeV2.choiceTitle, color: theme.colors.text }}>{label}</Text>
        <Text style={{ ...theme.typeV2.footnote, color: theme.colors.textMuted }}>{hint}</Text>
      </View>
    </TactilePressable>
  );
}

/** What the flow shows while Aurey works: her mark turning, what she is doing, nothing to press. */
export function FlowStatus({ title, message }: { title: string; message?: string }) {
  const theme = useTheme();

  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingBottom: 48 }}>
      <AureyMark size={88} thinking decorative />
      <Text
        accessibilityRole="header"
        style={{ ...theme.typeV2.cardTitle, color: theme.colors.text, textAlign: 'center' }}>
        {title}
      </Text>
      {message ? (
        <Text
          style={{ ...theme.typeV2.body, color: theme.colors.textMuted, textAlign: 'center', maxWidth: 280 }}>
          {message}
        </Text>
      ) : null}
    </View>
  );
}

export type FlowStat = { label: string; value: string };

/**
 * The end of a flow: a filled badge that settles in, what came out of it in one line, and a recap in
 * two or three small cards. Like a lesson's last screen, minus the confetti.
 */
export function FlowDone({
  title,
  description,
  stats = [],
}: {
  title: string;
  description?: string;
  stats?: FlowStat[];
}) {
  const theme = useTheme();

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, paddingBottom: 24 }}>
      <DoneBadge />
      <Text
        accessibilityRole="header"
        style={{ ...theme.typeV2.sceneTitle, color: theme.colors.text, textAlign: 'center' }}>
        {title}
      </Text>
      {description ? (
        <Text
          style={{ ...theme.typeV2.body, color: theme.colors.textMuted, textAlign: 'center', maxWidth: 300 }}>
          {description}
        </Text>
      ) : null}
      {stats.length > 0 ? (
        <View style={{ flexDirection: 'row', gap: 12, alignSelf: 'stretch', marginTop: 8 }}>
          {stats.map((stat) => (
            <StatCard key={stat.label} {...stat} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const BADGE = 96;

function DoneBadge() {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const enter = useSharedValue(0);

  useEffect(() => {
    enter.set(withTiming(1, { duration: reducedMotion ? 150 : 420, easing: theme.motion.easing.out }));
  }, [reducedMotion, enter, theme.motion.easing.out]);

  const style = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ scale: reducedMotion ? 1 : 0.85 + 0.15 * enter.value }],
  }));

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          width: BADGE,
          height: BADGE,
          borderRadius: BADGE / 2,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 6,
          backgroundColor: theme.colors.accentFill,
          boxShadow: `0 6px 0 ${theme.tactile.fillEdge}`,
        },
        style,
      ]}>
      <Icon name="check" size={46} color={theme.colors.onAccentFill} strokeWidth={2.4} />
    </Animated.View>
  );
}

function StatCard({ label, value }: FlowStat) {
  const theme = useTheme();

  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={{
        flex: 1,
        overflow: 'hidden',
        borderRadius: 14,
        borderWidth: theme.borderWidth.thick,
        borderColor: theme.colors.accentFill,
        backgroundColor: theme.colors.card,
      }}>
      <View style={{ alignItems: 'center', paddingVertical: 4, backgroundColor: theme.colors.accentFill }}>
        <Text
          style={{
            fontFamily: theme.fontFamily.bold,
            fontSize: 11,
            lineHeight: 14,
            letterSpacing: 0.8,
            textTransform: 'uppercase',
            color: theme.colors.onAccentFill,
          }}>
          {label}
        </Text>
      </View>
      <View style={{ alignItems: 'center', paddingVertical: 12 }}>
        <Text style={{ ...theme.typeV2.metric, color: theme.colors.accent, fontVariant: ['tabular-nums'] }}>
          {value}
        </Text>
      </View>
    </View>
  );
}
