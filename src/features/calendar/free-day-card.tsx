import { View } from 'react-native';

import { Card } from '@/components/ui/card';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { EMPTY } from '@/constants/copy';
import { CoffeeBreakMark } from '@/features/calendar/coffee-break-mark';
import { useTheme } from '@/hooks/use-theme';

/**
 * A day with nothing on it (CalendarioVuoto in the board): the day's heading,
 * then a card holding the coffee cup, "Giornata libera" and one soft action.
 * The heading sits outside the card, like the filled day's, so the panel keeps
 * its shape when a bar with something on it is tapped.
 */
export function FreeDayCard({ heading, onAdd }: { heading: string; onAdd: () => void }) {
  const theme = useTheme();

  return (
    <View style={{ gap: 10 }}>
      <Text
        numberOfLines={1}
        style={{ ...theme.typeV2.sectionLabel, color: theme.colors.textSubtle, textTransform: 'uppercase' }}>
        {heading}
      </Text>
      <Card
        v2
        style={{
          paddingTop: 22,
          paddingHorizontal: 20,
          paddingBottom: 18,
          alignItems: 'center',
          gap: 6,
        }}>
        {/* The board's 6 pt under the circle on top of the column's 6. */}
        <View style={{ marginBottom: 6 }}>
          <CoffeeBreakMark />
        </View>
        <Text accessibilityRole="header" style={{ ...theme.typeV2.cardHeading, textAlign: 'center' }}>
          {EMPTY.day.title}
        </Text>
        <Text
          style={{
            ...theme.typeV2.bodySmall,
            color: theme.colors.textMuted,
            textAlign: 'center',
            maxWidth: 260,
          }}>
          {EMPTY.day.description}
        </Text>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={EMPTY.day.action}
          onPress={onAdd}
          style={{
            marginTop: theme.spacing.sm,
            paddingVertical: 10,
            paddingHorizontal: 18,
            borderRadius: theme.radius.pill,
            backgroundColor: theme.colors.accentMuted,
          }}>
          <Text
            style={{
              ...theme.typeV2.bodySmall,
              fontFamily: theme.fontFamily.semibold,
              color: theme.colors.accent,
            }}>
            {EMPTY.day.action}
          </Text>
        </PressableScale>
      </Card>
    </View>
  );
}
