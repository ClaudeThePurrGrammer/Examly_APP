import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { GradientFill } from '@/components/ui/hero';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

/** Card heights of the three loading blocks, read off ImpostazioniCaricamento. */
const SKELETON_CARD_HEIGHTS = [66, 78, 200];

/**
 * Body placeholder while the settings load (the green header stays on
 * screen). Each block is a label bar over an empty card; the whole block
 * pulses together, like the board's `.sk`.
 */
export function SettingsSkeleton() {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  return (
    <PulseGroup reducedMotion={reducedMotion}>
      <View
        style={{ gap: 22 }}
        accessibilityState={{ busy: true }}
        accessibilityLabel="Carico le impostazioni">
        {SKELETON_CARD_HEIGHTS.map((height) => (
          <View key={height} style={{ gap: 10 }}>
            {/* The pulse is on the group, so these blocks must not pulse again. */}
            <View style={{ width: 70, height: 10, borderRadius: 5, backgroundColor: theme.colors.border }} />
            <View
              style={{
                height,
                borderRadius: theme.radius.card,
                borderWidth: theme.borderWidth.hairline,
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.card,
              }}
            />
          </View>
        ))}
      </View>
    </PulseGroup>
  );
}

// Opacity 1 -> 0.5 over 1.4 s, the same breathing as `Skeleton tone="solid"`.
// Started on mount of this dedicated component, not from a screen effect.
function PulseGroup({ reducedMotion, children }: { reducedMotion: boolean; children: React.ReactNode }) {
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (reducedMotion) return;
    opacity.set(
      withRepeat(
        withSequence(
          withTiming(0.5, { duration: 700, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 700, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      ),
    );
  }, [reducedMotion, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** The Account card: 44 pt monogram (radius 14), name, university, chevron. */
export function AccountRow({
  name,
  subtitle,
  onPress,
}: {
  name: string;
  subtitle: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  const initial = name.trim().charAt(0).toUpperCase() || 'S';
  return (
    <View
      style={{
        borderRadius: theme.radius.card,
        boxShadow: theme.elevation.card,
      }}>
      <PressableScale
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${subtitle}`}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.md,
          minHeight: 64,
          paddingHorizontal: theme.spacing.lg,
          backgroundColor: theme.colors.card,
          borderRadius: theme.radius.card,
          borderWidth: theme.borderWidth.hairline,
          borderColor: theme.colors.border,
        }}>
        {/* Two layers: the shadow can't live on the view that clips the gradient. */}
        <View style={{ width: 44, height: 44, borderRadius: 14, boxShadow: theme.elevation.avatar }}>
          <View
            style={{
              flex: 1,
              borderRadius: 14,
              overflow: 'hidden',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <GradientFill gradient={theme.hero.tile} />
            <Text style={{ ...theme.typeV2.sheetTitle, letterSpacing: 0, color: theme.colors.onAccentFill }}>
              {initial}
            </Text>
          </View>
        </View>
        <View style={{ flex: 1, gap: 1 }}>
          <Text
            numberOfLines={1}
            style={{ ...theme.typeV2.rowTitle, letterSpacing: 0, color: theme.colors.text }}>
            {name}
          </Text>
          <Text numberOfLines={1} style={{ ...theme.typeV2.footnote, color: theme.colors.textSubtle }}>
            {subtitle}
          </Text>
        </View>
        <Icon name="chevron-right" size={16} strokeWidth={2} color={theme.colors.textSubtle} />
      </PressableScale>
    </View>
  );
}
