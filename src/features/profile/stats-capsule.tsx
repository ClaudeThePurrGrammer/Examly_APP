import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

export type StatsCapsuleProps = {
  sessions: string;
  studied: string;
  preparation: string;
};

/**
 * The card that overlaps the header by 34 pt: Sessioni / Studiate /
 * Preparazione, three equal cells split by hairlines. Figures are tabular so
 * they do not jitter when a value changes.
 */
export function StatsCapsule({ sessions, studied, preparation }: StatsCapsuleProps) {
  const theme = useTheme();
  const cells = [
    { value: sessions, label: 'Sessioni' },
    { value: studied, label: 'Studiate' },
    { value: preparation, label: 'Preparazione' },
  ];

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 16,
        paddingHorizontal: 4,
        backgroundColor: theme.colors.card,
        borderWidth: theme.borderWidth.hairline,
        borderColor: theme.colors.border,
        borderRadius: theme.radius.panel,
        boxShadow: theme.elevation.capsule,
      }}>
      {cells.map((cell, index) => (
        <View key={cell.label} style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
          {index > 0 ? <View style={{ width: 1, height: 34, backgroundColor: theme.colors.border }} /> : null}
          <View
            accessible
            accessibilityLabel={`${cell.label}: ${cell.value}`}
            style={{ flex: 1, alignItems: 'center', gap: 1, paddingHorizontal: 2 }}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              style={{
                fontFamily: theme.fontFamily.semibold,
                fontSize: 24,
                lineHeight: 30,
                letterSpacing: -0.48,
                color: theme.colors.text,
                fontVariant: ['tabular-nums'],
              }}>
              {cell.value}
            </Text>
            <Text style={{ ...theme.typeV2.meta, color: theme.colors.textSubtle }}>{cell.label}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}
