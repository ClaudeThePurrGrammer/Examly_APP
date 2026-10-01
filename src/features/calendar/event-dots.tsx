import { View } from 'react-native';

import { KIND_META } from '@/features/calendar/kind-meta';
import { useTheme } from '@/hooks/use-theme';
import type { CalendarEvent } from '@/services/calendar.service';

/** Up to 3 small markers under a day cell — one per event kind, no count text. */
export function EventDots({ events }: { events: CalendarEvent[] }) {
  const theme = useTheme();

  return (
    <View style={{ flexDirection: 'row', gap: 3, height: 6 }}>
      {events.slice(0, 3).map((event) => {
        const dot = KIND_META[event.kind].dot(theme);
        return (
          <View
            key={event.id}
            style={{
              width: dot.size,
              height: dot.size,
              borderRadius: dot.size / 2,
              backgroundColor: dot.filled ? dot.color : 'transparent',
              borderWidth: dot.filled ? 0 : 1,
              borderColor: dot.color,
            }}
          />
        );
      })}
    </View>
  );
}
