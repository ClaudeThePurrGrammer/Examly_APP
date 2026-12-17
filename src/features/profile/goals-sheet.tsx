import { View } from 'react-native';

import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { DateField } from '@/components/ui/date-field';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import {
  DAILY_MINUTES_MAX,
  DAILY_MINUTES_MIN,
  PRIORITY_LABELS,
  PRIORITY_ORDER,
  stepDailyMinutes,
} from '@/features/profile/profile-logic';
import { useTheme } from '@/hooks/use-theme';
import type { ISODate, StudyPriority } from '@/types';
import { formatDuration, fromISODate } from '@/utils/date';

export type GoalsDraft = {
  priority: StudyPriority;
  dailyMinutes: number;
  targetDate: ISODate | null;
};

export type GoalsSheetProps = {
  visible: boolean;
  onClose: () => void;
  draft: GoalsDraft;
  onChange: (draft: GoalsDraft) => void;
  todayISO: ISODate;
  saving: boolean;
  failed: boolean;
  onSave: () => void;
};

/** "Modifica obiettivi": four priorities as radios, the daily rhythm as a stepper, the target date. */
export function GoalsSheet({
  visible,
  onClose,
  draft,
  onChange,
  todayISO,
  saving,
  failed,
  onSave,
}: GoalsSheetProps) {
  const theme = useTheme();
  const today = fromISODate(todayISO) ?? new Date();
  // A target already in the past stays selectable as it is, but a new one has to be today or later.
  const keepsPastDate = draft.targetDate !== null && draft.targetDate < todayISO;

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Obiettivi">
      <View style={{ gap: 16 }}>
        <View style={{ gap: theme.spacing.sm }} accessibilityRole="radiogroup" accessibilityLabel="Priorità">
          <FieldLabel>Priorità</FieldLabel>
          {PRIORITY_ORDER.map((priority) => {
            const checked = draft.priority === priority;
            return (
              <PressableScale
                key={priority}
                accessibilityRole="radio"
                accessibilityState={{ checked }}
                haptic="selection"
                onPress={() => onChange({ ...draft, priority })}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  minHeight: 48,
                  paddingHorizontal: 16,
                  borderRadius: theme.radius.base,
                  borderWidth: theme.borderWidth.hairline,
                  borderColor: checked ? theme.colors.accent : theme.colors.border,
                  backgroundColor: checked ? theme.colors.accentMuted : theme.colors.card,
                }}>
                <Text
                  style={{
                    flex: 1,
                    fontFamily: theme.fontFamily.medium,
                    fontSize: 15,
                    lineHeight: 20,
                    color: theme.colors.text,
                  }}>
                  {PRIORITY_LABELS[priority]}
                </Text>
                <View style={{ opacity: checked ? 1 : 0 }}>
                  <Icon name="check" size={18} strokeWidth={2.2} color={theme.colors.accent} />
                </View>
              </PressableScale>
            );
          })}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
          <View style={{ flex: 1, gap: theme.spacing.sm }}>
            <FieldLabel>Ritmo al giorno</FieldLabel>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                height: 48,
                paddingHorizontal: 6,
                borderRadius: theme.radius.base,
                borderWidth: theme.borderWidth.hairline,
                borderColor: theme.colors.border,
              }}>
              <StepButton
                label="Meno tempo"
                glyph="−"
                disabled={draft.dailyMinutes <= DAILY_MINUTES_MIN}
                onPress={() => onChange({ ...draft, dailyMinutes: stepDailyMinutes(draft.dailyMinutes, -1) })}
              />
              <Text
                accessibilityLiveRegion="polite"
                style={{
                  fontFamily: theme.fontFamily.semibold,
                  fontSize: 15,
                  lineHeight: 20,
                  color: theme.colors.text,
                  fontVariant: ['tabular-nums'],
                }}>
                {formatDuration(draft.dailyMinutes)}
              </Text>
              <StepButton
                label="Più tempo"
                glyph="+"
                disabled={draft.dailyMinutes >= DAILY_MINUTES_MAX}
                onPress={() => onChange({ ...draft, dailyMinutes: stepDailyMinutes(draft.dailyMinutes, 1) })}
              />
            </View>
          </View>

          <View style={{ flex: 1 }}>
            <DateField
              label="Pronto entro"
              value={draft.targetDate}
              onChange={(targetDate) => onChange({ ...draft, targetDate })}
              onClear={() => onChange({ ...draft, targetDate: null })}
              minimumDate={keepsPastDate ? undefined : today}
              placeholder="Nessuna data"
            />
          </View>
        </View>

        {failed ? (
          <Text style={{ ...theme.typeV2.footnote, color: theme.colors.textMuted }} accessibilityRole="alert">
            Non sono riuscito a salvare. Riprova.
          </Text>
        ) : null}
        <Button label={saving ? 'Salvo…' : 'Salva'} disabled={saving} onPress={onSave} />
      </View>
    </BottomSheet>
  );
}

/** Same look as `TextField`'s label, so the stepper and the date field line up. */
function FieldLabel({ children }: { children: string }) {
  return (
    <Text variant="label" tone="muted" style={{ textTransform: 'uppercase' }}>
      {children}
    </Text>
  );
}

function StepButton({
  label,
  glyph,
  disabled,
  onPress,
}: {
  label: string;
  glyph: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      haptic="selection"
      onPress={onPress}
      style={{
        width: 36,
        height: 36,
        borderRadius: theme.radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.muted,
        opacity: disabled ? 0.4 : 1,
      }}>
      <Text
        style={{
          fontFamily: theme.fontFamily.medium,
          fontSize: 20,
          lineHeight: 24,
          color: theme.colors.text,
        }}>
        {glyph}
      </Text>
    </PressableScale>
  );
}
