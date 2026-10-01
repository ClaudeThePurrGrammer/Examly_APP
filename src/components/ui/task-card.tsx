import { memo } from 'react';
import { View, type AccessibilityActionEvent, type AccessibilityActionInfo } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { formatDuration } from '@/utils/date';

export type TaskCardProps = {
  title: string;
  durationMinutes: number;
  done?: boolean;
  onPress?: () => void;
  /** Opens a contextual menu with the row's primary actions. */
  onLongPress?: () => void;
  /**
   * Tappable equivalents of a `SwipeableRow`'s gestures — a screen reader
   * can't drag a row, so the same actions surface in its actions menu.
   */
  accessibilityActions?: AccessibilityActionInfo[];
  onAccessibilityAction?: (event: AccessibilityActionEvent) => void;
};

/** One row in "Piano di oggi": a checkable task with its time budget. */
export const TaskCard = memo(function TaskCard({
  title,
  durationMinutes,
  done = false,
  onPress,
  onLongPress,
  accessibilityActions,
  onAccessibilityAction,
}: TaskCardProps) {
  const theme = useTheme();

  return (
    <PressableScale
      disabled={!onPress && !onLongPress}
      onPress={onPress}
      onLongPress={onLongPress}
      // The platform default, not 350ms. Now that a tap toggles both ways,
      // the second tap is a deliberate one — you look at the row, then press
      // it again — and a deliberate press is often longer than a third of a
      // second. At 350ms it opened the menu instead of un-ticking.
      delayLongPress={500}
      // A checkbox, not a button: the row's tap toggles, and a screen
      // reader should announce it as ticked or not rather than as something
      // you merely press.
      accessibilityRole={onPress ? 'checkbox' : undefined}
      // Both spellings on purpose: `accessibilityState` is what VoiceOver
      // and TalkBack read, `aria-checked` is what react-native-web puts in
      // the DOM — with only the first, the web build announced the row as a
      // checkbox whose state was nowhere to be found.
      accessibilityState={onPress ? { checked: done } : undefined}
      aria-checked={onPress ? done : undefined}
      accessibilityLabel={
        onPress
          ? `${title}, ${formatDuration(durationMinutes)}${done ? ', completata' : ''}`
          : undefined
      }
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={onAccessibilityAction}
      android_ripple={onPress ? { color: theme.colors.accentMuted } : undefined}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.md,
        paddingVertical: theme.spacing.md,
        opacity: pressed ? 0.7 : 1,
      })}>
      {/* A filled circle, not an outlined square: at rest it's a soft well
          waiting to be filled, ticked it's the accent. An empty outlined box
          reads as a form field. */}
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: theme.radius.pill,
          backgroundColor: done ? theme.colors.accent : theme.colors.muted,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {done ? <Icon name="check" size={13} color={theme.colors.onAccent} /> : null}
      </View>

      <Text
        variant="bodyMedium"
        tone={done ? 'subtle' : 'default'}
        style={{ flex: 1, textDecorationLine: done ? 'line-through' : 'none' }}>
        {title}
      </Text>

      <View
        style={{
          paddingHorizontal: theme.spacing.sm,
          paddingVertical: 3,
          borderRadius: theme.radius.pill,
          backgroundColor: done ? theme.colors.grouped : theme.colors.muted,
        }}>
        <Text variant="label" tone={done ? 'subtle' : 'muted'} style={{ letterSpacing: 0 }}>
          {formatDuration(durationMinutes)}
        </Text>
      </View>
    </PressableScale>
  );
});
