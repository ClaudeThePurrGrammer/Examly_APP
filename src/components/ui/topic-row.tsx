import { memo } from 'react';
import { Pressable, View } from 'react-native';

import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { masteryToTicks } from '@/components/ui/topic-row-ticks';
import { useTheme } from '@/hooks/use-theme';

export type TopicRowProps = {
  title: string;
  /** Shown under the title — e.g. the course, when a list spans several exams. */
  subtitle?: string;
  /** 0–100. */
  masteryPercent: number;
  statusLabel: string;
  statusTone: BadgeTone;
  onPress?: () => void;
  /** Opens a contextual menu with the row's primary actions. */
  onLongPress?: () => void;
  showDivider?: boolean;
  /** `ticks`: 4 mastery ticks + a "more" button instead of badge, percent and chevron. */
  variant?: 'default' | 'ticks';
};

/**
 * One argomento in an exam's list: name, status, mastery, tap to open.
 * Memoized — this row (with its own `PressableScale` spring) can appear
 * dozens of times in `Progressi`'s aggregate topic list, so it shouldn't
 * re-render just because an unrelated sibling section re-rendered.
 */
export const TopicRow = memo(function TopicRow({
  title,
  subtitle,
  masteryPercent,
  statusLabel,
  statusTone,
  onPress,
  onLongPress,
  showDivider = false,
  variant = 'default',
}: TopicRowProps) {
  const theme = useTheme();
  const ticks = variant === 'ticks';
  const filled = masteryToTicks(masteryPercent);
  // Same reading as the design: <=1 lagging (warm, the `attenzione` meaning),
  // 2 in progress (accentTick, the board's .8-alpha green), 3-4 consolidated (accent).
  const tickColor =
    filled <= 1 ? theme.colors.warm : filled === 2 ? theme.colors.accentTick : theme.colors.accent;

  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      // In `ticks` the badge and percent are not rendered, so the label must carry them
      // even when the row isn't tappable.
      accessibilityLabel={
        onPress || ticks
          ? `${title}${subtitle ? `, ${subtitle}` : ''}, ${statusLabel}, ${masteryPercent}%`
          : undefined
      }
      // The row is one accessible element on iOS and swallows the inner "more"
      // button, so that action is also exposed as a custom accessibility action.
      accessibilityActions={ticks && onLongPress ? [{ name: 'longpress', label: 'Altre azioni' }] : undefined}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'longpress') onLongPress?.();
      }}
      android_ripple={onPress ? { color: theme.colors.accentMuted } : undefined}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.md,
        paddingVertical: ticks ? 14 : theme.spacing.md,
        paddingHorizontal: theme.spacing.lg,
        borderTopWidth: showDivider ? theme.borderWidth.hairline : 0,
        borderTopColor: theme.colors.border,
        opacity: pressed ? 0.7 : 1,
      })}>
      <View style={{ flex: 1, gap: ticks ? 0 : theme.spacing.xs }}>
        {ticks ? (
          <Text style={{ ...theme.typeV2.rowTitle, color: theme.colors.text }}>{title}</Text>
        ) : (
          <Text variant="bodyMedium">{title}</Text>
        )}
        {subtitle ? (
          ticks ? (
            <Text style={{ ...theme.typeV2.meta, color: theme.colors.textSubtle, marginTop: 1 }}>
              {subtitle}
            </Text>
          ) : (
            <Text variant="caption" tone="muted">
              {subtitle}
            </Text>
          )
        ) : null}
        {ticks ? (
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            // 6 under the title group (board: gap 1 title-sub, 6 to the ticks).
            style={{ flexDirection: 'row', gap: 3, marginTop: 6 }}>
            {[0, 1, 2, 3].map((tick) => (
              <View
                key={tick}
                style={{
                  width: 18,
                  height: 5,
                  borderRadius: 3,
                  backgroundColor: tick < filled ? tickColor : theme.colors.border,
                }}
              />
            ))}
          </View>
        ) : (
          <Badge label={statusLabel} tone={statusTone} />
        )}
      </View>
      {ticks ? (
        onLongPress ? (
          <Pressable
            onPress={onLongPress}
            accessible={false}
            hitSlop={4}
            style={{
              width: 36,
              height: 36,
              marginRight: -theme.spacing.sm,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Icon name="more" size={20} color={theme.colors.textSubtle} />
          </Pressable>
        ) : null
      ) : (
        <>
          <Text variant="bodyMedium" tone="muted">
            {masteryPercent}%
          </Text>
          {onPress ? <Icon name="chevron-right" size={16} color={theme.colors.textSubtle} /> : null}
        </>
      )}
    </PressableScale>
  );
});
