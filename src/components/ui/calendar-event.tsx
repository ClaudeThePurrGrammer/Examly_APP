import { memo } from 'react';
import { Pressable, View, type AccessibilityActionEvent, type AccessibilityActionInfo } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { formatDuration } from '@/utils/date';

export type CalendarEventRowProps = {
  icon: IconName;
  iconColor: string;
  /** Wash behind the glyph — `KIND_META[kind].tint(theme).background`. */
  iconBackground?: string;
  title: string;
  subtitle?: string;
  startTime?: string;
  endTime?: string;
  durationMinutes?: number;
  onPress: () => void;
  showDivider?: boolean;
  /**
   * Reachable equivalents for a `SwipeableRow`'s left/right swipe actions —
   * a VoiceOver/TalkBack user can't perform the pan gesture, so the same
   * actions surface in the row's accessibility actions menu instead.
   */
  accessibilityActions?: AccessibilityActionInfo[];
  onAccessibilityAction?: (event: AccessibilityActionEvent) => void;
};

/**
 * One event in a day's agenda — esame, scadenza, lezione, sessione or task.
 * Kind-specific icon/color come from the caller (`features/calendar/kind-meta`
 * decides those); this component only knows how to lay the row out.
 */
export const CalendarEventRow = memo(function CalendarEventRow({
  icon,
  iconColor,
  iconBackground,
  title,
  subtitle,
  startTime,
  endTime,
  durationMinutes,
  onPress,
  showDivider = false,
  accessibilityActions,
  onAccessibilityAction,
}: CalendarEventRowProps) {
  const theme = useTheme();
  const timeLabel = startTime
    ? endTime
      ? `${startTime}–${endTime}`
      : startTime
    : durationMinutes
      ? formatDuration(durationMinutes)
      : null;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}${subtitle ? `, ${subtitle}` : ''}${timeLabel ? `, ${timeLabel}` : ''}`}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={onAccessibilityAction}
      android_ripple={{ color: theme.colors.accentMuted }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.md,
        paddingVertical: theme.spacing.md,
        paddingHorizontal: theme.spacing.lg,
        borderTopWidth: showDivider ? theme.borderWidth.hairline : 0,
        borderTopColor: theme.colors.border,
        opacity: pressed ? 0.7 : 1,
      })}>
      {/* A washed disc, not a bare glyph: it gives the row a left edge to
          line up against and carries the kind's colour, so a lezione and a
          scadenza are told apart before the words are read. */}
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: theme.radius.pill,
          backgroundColor: iconBackground ?? theme.colors.muted,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Icon name={icon} size={18} color={iconColor} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyMedium">{title}</Text>
        {subtitle ? (
          <Text variant="caption" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {timeLabel ? (
        <View
          style={{
            paddingHorizontal: theme.spacing.sm,
            paddingVertical: 4,
            borderRadius: theme.radius.pill,
            backgroundColor: theme.colors.muted,
          }}>
          <Text variant="caption" tone="muted" style={{ fontSize: 13 }}>
            {timeLabel}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
});
