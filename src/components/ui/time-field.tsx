import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { useTheme } from '@/hooks/use-theme';
import { isValidTime } from '@/utils/date';

export type TimeFieldProps = {
  label?: string;
  /** `HH:MM`, or an empty string while nothing has been chosen yet. */
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string | null;
  hint?: string;
  accessibilityLabel?: string;
  /** Where the picker opens while the field is still empty — 9 for a morning start, 11 for its end. */
  fallbackHour?: number;
};

/** `HH:MM` → a Date today at that time, for the picker's `value`. */
function toDate(value: string, fallbackHour: number): Date {
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate(), fallbackHour, 0);
  if (!isValidTime(value)) return base;
  const [hours, minutes] = value.split(':').map(Number);
  base.setHours(hours, minutes, 0, 0);
  return base;
}

/** A Date → `HH:MM`, zero-padded, which is the format the whole app stores times in. */
function toTimeString(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/**
 * `DateField`'s sibling for a time of day — used by the lezione form's Inizio
 * and Fine, which until now were two typed `HH:MM` fields with their own
 * "Orario non valido" message. Same reasoning, same clothes: nothing to parse,
 * and the field looks like every other field in the form.
 *
 * `fallbackHour` is where the picker opens when the field is still empty, so
 * "Inizio" starts at a plausible morning hour instead of whatever o'clock it
 * happens to be.
 *
 * Web falls back to typed entry, because the native picker renders nothing
 * there — see `DateField` for the whole story.
 */
export function TimeField({
  label,
  value,
  onChange,
  placeholder = 'Scegli l’ora',
  error,
  hint,
  accessibilityLabel,
  fallbackHour = 9,
}: TimeFieldProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);

  if (Platform.OS === 'web') {
    return (
      <TextField
        label={label}
        placeholder="09:00"
        value={value}
        onChangeText={onChange}
        keyboardType="number-pad"
        maxLength={5}
        error={error}
        hint={hint}
      />
    );
  }

  const onPick = (event: DateTimePickerEvent, picked?: Date) => {
    if (Platform.OS !== 'ios') setOpen(false);
    if (event.type === 'dismissed' || !picked) return;
    onChange(toTimeString(picked));
  };

  const ringColor = error ? theme.colors.danger : open ? theme.colors.accent : null;

  return (
    <View style={{ gap: theme.spacing.sm }}>
      {label ? (
        <Text variant="label" tone="muted" style={{ textTransform: 'uppercase' }}>
          {label}
        </Text>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? (value ? `${label ?? 'Ora'}: ${value}` : placeholder)}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((wasOpen) => !wasOpen)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.sm,
          backgroundColor: open ? theme.colors.card : theme.colors.muted,
          borderWidth: theme.borderWidth.thick,
          borderColor: ringColor ?? 'transparent',
          borderRadius: theme.radius.base,
          paddingHorizontal: theme.spacing.lg,
          paddingVertical: theme.spacing.md,
        }}>
        <Text variant="body" tone={value ? 'default' : 'subtle'} style={{ flex: 1 }} numberOfLines={1}>
          {value || placeholder}
        </Text>
        <Icon name="clock" size={18} color={open ? theme.colors.accent : theme.colors.textMuted} />
      </Pressable>

      {open ? (
        <DateTimePicker
          value={toDate(value, fallbackHour)}
          mode="time"
          minuteInterval={5}
          is24Hour
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          accentColor={theme.colors.accent}
          onChange={onPick}
        />
      ) : null}

      {error ? (
        <Text variant="caption" style={{ color: theme.colors.danger }}>
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" tone="subtle">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
