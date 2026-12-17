import { View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import type { MasteryLevel } from '@/types';

/**
 * Mastery as the data holds it: a number from 0 to 4, shown as four ticks.
 * Translating it into a percentage and then repeating it in a status pill
 * said the same thing three times.
 */
export function MasteryTicks({ mastery }: { mastery: MasteryLevel }) {
  const theme = useTheme();

  return (
    <View
      accessible
      accessibilityLabel={`Padronanza ${mastery} su 4`}
      style={{ flexDirection: 'row', gap: 3 }}>
      {[0, 1, 2, 3].map((tick) => (
        <View
          key={tick}
          style={{
            width: 14,
            height: 6,
            borderRadius: 3,
            backgroundColor: tick < mastery ? theme.colors.accent : theme.colors.border,
          }}
        />
      ))}
    </View>
  );
}
