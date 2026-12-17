import { View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { GradientFill } from '@/components/ui/hero';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';
import type { Weekday } from '@/types';
import { formatDuration } from '@/utils/date';

/** Monday first: how Italian students read a week. */
const WEEK: Weekday[] = [1, 2, 3, 4, 5, 6, 0];
/** Same fallback the step applies on "Continua" when no day is chosen. */
const FALLBACK_DAYS = 5;
/** Height of a bar for a day that is switched off. */
const OFF_BAR = 6;

/** "Il tuo ritmo": the weekly total the plan will work with, live as the chips change. */
export function RhythmCard({ dailyMinutes, days }: { dailyMinutes: number; days: Weekday[] }) {
  const theme = useTheme();
  const count = days.length === 0 ? FALLBACK_DAYS : days.length;
  const sub =
    days.length === 0
      ? 'Nessun giorno scelto: useremo lun–ven.'
      : `${formatDuration(dailyMinutes)} al giorno × ${count} ${count === 1 ? 'giorno' : 'giorni'}`;

  return (
    // Own gradient and shadow, not `HeroCard`: the board's rhythm card is a 24 pt panel on the
    // 3-stop `hero.rhythm` gradient with its own shadow. Two layers so the clip doesn't eat the shadow.
    <View style={{ borderRadius: theme.radius.panel, boxShadow: theme.elevation.rhythm }}>
      <View
        style={{
          borderRadius: theme.radius.panel,
          overflow: 'hidden',
          paddingVertical: 18,
          paddingHorizontal: 20,
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: theme.spacing.lg,
        }}>
        <GradientFill gradient={theme.hero.rhythm} />
        <Glow />
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            style={{
              ...theme.typeV2.sectionLabel,
              // The board tracks this label at +0.08em (0.88 pt), a touch wider than `sectionLabel`.
              fontFamily: theme.fontFamily.semibold,
              letterSpacing: 0.88,
              color: theme.hero.onMuted,
              textTransform: 'uppercase',
            }}>
            Il tuo ritmo
          </Text>
          <Text
            style={{
              ...theme.typeV2.stepTitleLarge,
              color: theme.hero.on,
            }}>
            {formatDuration(dailyMinutes * count)}
            <Text
              style={{ ...theme.typeV2.body, fontFamily: theme.fontFamily.medium, color: theme.hero.onSoft }}>
              {' a settimana'}
            </Text>
          </Text>
          <Text style={{ ...theme.typeV2.footnote, color: theme.hero.onMuted }}>{sub}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 5, height: 64 }}>
          {WEEK.map((day) => {
            const on = days.includes(day);
            return <Bar key={day} on={on} height={on ? 10 + (dailyMinutes / 240) * 44 : OFF_BAR} />;
          })}
        </View>
      </View>
    </View>
  );
}

/** The 200 pt white glow in the card's top-right corner (board: top -70, right -60, 0.18). */
function Glow() {
  const theme = useTheme();
  return (
    <Svg pointerEvents="none" width={200} height={200} style={{ position: 'absolute', top: -70, right: -60 }}>
      <Defs>
        {/* CSS `circle` is farthest-corner: the half-diagonal of the square, 70.71 % of its side. */}
        <RadialGradient id="rhythmGlow" cx="50%" cy="50%" r="70.71%">
          <Stop offset="0" stopColor={theme.hero.on} stopOpacity={0.18} />
          <Stop offset="0.68" stopColor={theme.hero.on} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={100} cy={100} r={100} fill="url(#rhythmGlow)" />
    </Svg>
  );
}

function Bar({ on, height }: { on: boolean; height: number }) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  // Read outside the worklet so it doesn't capture the whole theme object.
  const easing = theme.motion.easing.out;
  const colorEasing = theme.motion.easing.press;
  const color = on ? theme.hero.on : theme.hero.barOnHeroSoft;

  const style = useAnimatedStyle(() => ({
    height: reducedMotion ? height : withTiming(height, { duration: 360, easing }),
    // The board also eases the colour over 200 ms when a day is toggled.
    backgroundColor: reducedMotion ? color : withTiming(color, { duration: 200, easing: colorEasing }),
  }));

  return <Animated.View style={[{ width: 8, borderRadius: theme.radius.bar, opacity: 0.95 }, style]} />;
}
