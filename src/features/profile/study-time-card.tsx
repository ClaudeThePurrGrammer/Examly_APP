import { useState } from 'react';
import { View } from 'react-native';

import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { GrowBar } from '@/features/profile/profile-motion';
import {
  barHeight,
  dayAriaLabel,
  dayReadout,
  sessionsLabel,
  todayIndex,
  WEEKDAY_LETTER,
  type WeekPlan,
} from '@/features/profile/profile-logic';
import { useTheme } from '@/hooks/use-theme';
import type { ISODate } from '@/types';
import { formatDuration } from '@/utils/date';

/** Opacity of the accent bar for days already gone and for today (board: .38 / .62). */
const PAST_OPACITY = 0.38;
const TODAY_OPACITY = 0.62;
const BAR_AREA_HEIGHT = 84;

export type StudyTimeCardProps = {
  totalStudiedMinutes: number;
  week: WeekPlan;
  todayISO: ISODate;
};

/**
 * "Tempo di studio": the total studied so far, then the week's planned minutes
 * as seven tappable bars. The hours stay in the background on purpose (the
 * note under the card says so): this is a calm summary, not a score.
 */
export function StudyTimeCard({ totalStudiedMinutes, week, todayISO }: StudyTimeCardProps) {
  const theme = useTheme();
  const today = todayIndex(todayISO);
  const [selected, setSelected] = useState(today);
  const longest = Math.max(0, ...week.minutes);
  const planned = week.minutes.reduce((sum, minutes) => sum + minutes, 0);

  return (
    <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={{ ...theme.typeV2.cardHeading, color: theme.colors.text }}>
        Tempo di studio
      </Text>

      <View
        style={{
          gap: 16,
          paddingTop: 18,
          paddingHorizontal: 16,
          paddingBottom: 14,
          borderRadius: theme.radius.card,
          backgroundColor: theme.colors.card,
          borderWidth: theme.borderWidth.hairline,
          borderColor: theme.colors.border,
          boxShadow: theme.elevation.card,
        }}>
        <View
          style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ gap: 1 }}>
            <Text
              style={{
                fontFamily: theme.fontFamily.semibold,
                fontSize: 30,
                lineHeight: 34,
                letterSpacing: -0.9,
                color: theme.colors.text,
                fontVariant: ['tabular-nums'],
              }}>
              {formatDuration(totalStudiedMinutes)}
            </Text>
            <Text style={{ ...theme.typeV2.footnote, color: theme.colors.textSubtle }}>
              studiate in totale
            </Text>
          </View>
          <Text
            accessibilityLiveRegion="polite"
            style={{
              fontFamily: theme.fontFamily.semibold,
              fontSize: 13,
              lineHeight: 18,
              color: theme.colors.accent,
              fontVariant: ['tabular-nums'],
              textAlign: 'right',
            }}>
            {dayReadout(selected, week.minutes[selected])}
          </Text>
        </View>

        <View
          accessibilityLabel="Minuti pianificati questa settimana"
          style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: BAR_AREA_HEIGHT }}>
          {week.minutes.map((minutes, index) => {
            const isSelected = selected === index;
            const isToday = index === today;
            const fillOpacity = isSelected ? 1 : index < today ? PAST_OPACITY : isToday ? TODAY_OPACITY : 1;
            const fill = isSelected || index <= today ? theme.colors.accent : theme.colors.border;

            return (
              <View key={week.dates[index]} style={{ flex: 1 }}>
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel={dayAriaLabel(index, minutes, isToday)}
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => setSelected(index)}
                  style={{ height: BAR_AREA_HEIGHT, justifyContent: 'flex-end', gap: 6 }}>
                  <GrowBar delay={380 + index * 40} style={{ height: barHeight(minutes, longest) }}>
                    <View
                      style={{
                        flex: 1,
                        borderRadius: theme.radius.sm,
                        backgroundColor: fill,
                        opacity: fillOpacity,
                      }}
                    />
                  </GrowBar>
                  <Text
                    style={{
                      textAlign: 'center',
                      fontFamily: isToday ? theme.fontFamily.bold : theme.fontFamily.medium,
                      fontSize: 12,
                      lineHeight: 15,
                      color: isSelected || isToday ? theme.colors.accent : theme.colors.textSubtle,
                    }}>
                    {WEEKDAY_LETTER[index]}
                  </Text>
                </PressableScale>
              </View>
            );
          })}
        </View>

        <View
          style={{
            flexDirection: 'row',
            gap: 20,
            paddingTop: 12,
            borderTopWidth: theme.borderWidth.hairline,
            borderTopColor: theme.colors.border,
          }}>
          <SummaryCell value={sessionsLabel(week.sessions)} label="questa settimana" />
          <SummaryCell value={formatDuration(planned)} label="pianificate" />
        </View>
      </View>

      <Text
        style={{
          ...theme.typeV2.meta,
          lineHeight: 17,
          color: theme.colors.textSubtle,
          paddingHorizontal: 4,
        }}>
        Le ore dicono quanto hai studiato, non quanto sai: per questo qui restano sullo sfondo.
      </Text>
    </View>
  );
}

function SummaryCell({ value, label }: { value: string; label: string }) {
  const theme = useTheme();
  return (
    <View style={{ gap: 1 }}>
      <Text
        style={{
          fontFamily: theme.fontFamily.semibold,
          fontSize: 15,
          lineHeight: 20,
          color: theme.colors.text,
          fontVariant: ['tabular-nums'],
        }}>
        {value}
      </Text>
      <Text style={{ ...theme.typeV2.meta, color: theme.colors.textSubtle }}>{label}</Text>
    </View>
  );
}
