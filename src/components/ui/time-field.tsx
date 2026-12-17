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
  /**
   * Warm border without a message: the owner prints the line itself, once, for
   * a pair of tiles. Native only; the web fallback shows `error` as before.
   */
  hasError?: boolean;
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
  hasError = false,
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

  // Warm is the family of "you forgot something"; the danger red is for a
  // rejected value, which the `error` text carries.
  const ringColor = hasError
    ? theme.colors.warm
    : error
      ? theme.colors.danger
      : open
        ? theme.colors.accent
        : null;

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
          // A forgotten field is the boards' 1 pt warm edge with a soft warm halo (same as
          // FloatingField), not the 2 pt ring of focus; the extra pt of padding keeps the box size.
          borderWidth: hasError ? theme.borderWidth.hairline : theme.borderWidth.thick,
          borderColor: ringColor ?? 'transparent',
          boxShadow: hasError ? `0 0 0 3px ${theme.colors.warmMuted}` : undefined,
          borderRadius: theme.radius.base,
          paddingHorizontal: theme.spacing.lg + (hasError ? 1 : 0),
          paddingVertical: theme.spacing.md + (hasError ? 1 : 0),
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
          // iOS draws the picker from the system appearance; the app theme can differ from it
          // (light app on a dark phone gave white digits on a white sheet).
          themeVariant={theme.isDark ? 'dark' : 'light'}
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
