import { Pressable, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { formatShortDate, PRIORITY_LABELS } from '@/features/profile/profile-logic';
import { useTheme } from '@/hooks/use-theme';
import type { StudyPreferences } from '@/types';
import { formatDuration } from '@/utils/date';

export type GoalsSectionProps = {
  preferences: StudyPreferences;
  onEdit: () => void;
};

/** "Obiettivi": the stated priority as a green tile, rhythm and target date as two small cards. */
export function GoalsSection({ preferences, onEdit }: GoalsSectionProps) {
  const theme = useTheme();

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text accessibilityRole="header" style={{ ...theme.typeV2.cardHeading, color: theme.colors.text }}>
          Obiettivi
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Modifica obiettivi"
          hitSlop={{ top: 12, bottom: 12, left: 16, right: 0 }}
          onPress={onEdit}>
          <Text
            style={{
              fontFamily: theme.fontFamily.semibold,
              fontSize: 15,
              lineHeight: 20,
              color: theme.colors.accent,
            }}>
            Modifica
          </Text>
        </Pressable>
      </View>

      <View
        style={{
          gap: 2,
          paddingVertical: 16,
          paddingHorizontal: 18,
          borderRadius: theme.radius.card,
          backgroundColor: theme.colors.accentMuted,
        }}>
        <Text style={{ ...theme.typeV2.metaLabel, color: theme.colors.accent }}>Priorità</Text>
        <Text
          style={{
            ...theme.typeV2.metric,
            lineHeight: 26,
            color: theme.colors.accent,
          }}>
          {PRIORITY_LABELS[preferences.priority]}
        </Text>
      </View>

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <GoalTile icon="clock" value={formatDuration(preferences.dailyMinutes)} label="al giorno · ritmo" />
        <GoalTile icon="calendar" value={formatShortDate(preferences.targetDate)} label="pronto entro" />
      </View>
    </View>
  );
}

function GoalTile({ icon, value, label }: { icon: IconName; value: string; label: string }) {
  const theme = useTheme();

  return (
    <View
      style={{
        flex: 1,
        gap: 10,
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: theme.radius.card,
        backgroundColor: theme.colors.card,
        borderWidth: theme.borderWidth.hairline,
        borderColor: theme.colors.border,
      }}>
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: theme.radius.pill,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.colors.accentMuted,
        }}>
        <Icon name={icon} size={16} strokeWidth={1.9} color={theme.colors.accent} />
      </View>
      <View style={{ gap: 1 }}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={{ ...theme.typeV2.metric, color: theme.colors.text, fontVariant: ['tabular-nums'] }}>
          {value}
        </Text>
        <Text style={{ ...theme.typeV2.footnote, color: theme.colors.textSubtle }}>{label}</Text>
      </View>
    </View>
  );
}
