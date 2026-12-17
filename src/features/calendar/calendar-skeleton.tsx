import { View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useTheme } from '@/hooks/use-theme';

/** Six rows is the most any month needs, so the card never changes height. */
const WEEKS = 6;
const DAYS = 7;

/** The route card's height once loaded: 16 + 40 + 12 + 124 + 12 + 30 + 14. */
const ROUTE_CARD_HEIGHT = 248;

/**
 * What the Calendario tab shows while it loads: the route card's block, the
 * day's heading and a card with two rows, in the order and sizes of the page
 * that replaces it. `CalendarSkeleton` below stays for the Agenda.
 */
export function RouteSkeleton() {
  const theme = useTheme();

  return (
    <>
      <Skeleton height={ROUTE_CARD_HEIGHT} radius={theme.radius.card} tone="subtle" />
      <View style={{ gap: 10 }}>
        <Skeleton width="45%" height={14} />
        <Card v2 style={{ gap: theme.spacing.sm }}>
          <Skeleton width="60%" height={16} />
          <Skeleton width="35%" height={12} />
          <Skeleton width="50%" height={16} />
          <Skeleton width="30%" height={12} />
        </Card>
      </View>
    </>
  );
}

/**
 * What Calendario shows while its data loads.
 *
 * Deliberately not the generic `SkeletonList`: three rounded rows look nothing
 * like a month, so when the real content arrived the segmented control, the
 * month title, a six-week grid and the day's events all appeared at once and
 * the page jumped by a few hundred points. This stands in the same shapes, at
 * the same sizes, in the same order — the grid card is even sized for six
 * weeks, the tallest a month can be — so the data landing only changes what
 * the blocks say, never where they are.
 */
export function CalendarSkeleton() {
  const theme = useTheme();

  return (
    <>
      {/* The Mese / Settimana switch. */}
      <Skeleton height={36} radius={theme.radius.pill} />

      {/* Month title and the two period arrows. */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.sm,
          marginTop: -theme.spacing.sm,
        }}>
        <View style={{ flex: 1 }}>
          <Skeleton width="55%" height={22} />
        </View>
        <Skeleton width={32} height={32} radius={theme.radius.pill} />
        <Skeleton width={32} height={32} radius={theme.radius.pill} />
      </View>

      <Card style={{ gap: theme.spacing.xs, paddingHorizontal: theme.spacing.sm }}>
        {/* L M M G V S D */}
        <View style={{ flexDirection: 'row' }}>
          {Array.from({ length: DAYS }).map((_, index) => (
            <View key={index} style={{ flex: 1, alignItems: 'center', paddingVertical: theme.spacing.xs }}>
              <Skeleton width={10} height={10} radius={theme.radius.sm} tone="subtle" />
            </View>
          ))}
        </View>

        {Array.from({ length: WEEKS }).map((_, weekIndex) => (
          <View key={weekIndex} style={{ flexDirection: 'row' }}>
            {Array.from({ length: DAYS }).map((_, dayIndex) => (
              <View
                key={dayIndex}
                // `gap: 3` and the vertical padding match `MonthGrid`'s cell,
                // which also reserves room under each number for its dots.
                style={{ flex: 1, alignItems: 'center', paddingVertical: theme.spacing.xs, gap: 3 }}>
                <Skeleton width={32} height={32} radius={theme.radius.pill} tone="subtle" />
                <View style={{ height: 4 }} />
              </View>
            ))}
          </View>
        ))}
      </Card>

      {/* The selected day's heading, then a couple of its events. */}
      <View style={{ gap: theme.spacing.md }}>
        <Skeleton width="45%" height={18} />
        <Card style={{ gap: theme.spacing.sm }}>
          <Skeleton width="60%" height={16} />
          <Skeleton width="35%" height={12} />
        </Card>
        <Card style={{ gap: theme.spacing.sm }}>
          <Skeleton width="50%" height={16} />
          <Skeleton width="30%" height={12} />
        </Card>
      </View>
    </>
  );
}
