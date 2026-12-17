import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { useTheme } from '@/hooks/use-theme';
import type { ISODate } from '@/types';
import { fromDisplayDate, fromISODate, toDisplayDate, toISODate } from '@/utils/date';

export type DateFieldProps = {
  label?: string;
  /** ISO value, or `null` while nothing has been chosen yet. */
  value: ISODate | null;
  onChange: (value: ISODate) => void;
  /** Shown while `value` is null. */
  placeholder?: string;
  /** Earliest selectable day — pass `startOfDay(new Date())` where a past date is meaningless. */
  minimumDate?: Date;
  maximumDate?: Date;
  error?: string | null;
  hint?: string;
  /** Spoken label; falls back to the visible label plus the chosen date. */
  accessibilityLabel?: string;
  /**
   * Pass this for an optional date (onboarding's "Data obiettivo"): a chosen
   * day then gets a small clear control, because a picker on its own can only
   * ever change a date, never take it back.
   */
  onClear?: () => void;
};

/** Midnight of a given day — the picker works in local `Date`s, the form in ISO strings. */
function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * The app's one date input: a field that opens the platform's date picker.
 *
 * It exists because dates used to be entered two different ways — the native
 * picker in "Aggiungi esame", a typed `GG/MM/AAAA` TextField in the calendar's
 * scadenze and promemoria. Typing a date means a format to get wrong, an error
 * message per form, and four copies of the same parsing. Here there is nothing
 * to parse: whatever comes out of the picker is a real day.
 *
 * It deliberately wears `TextField`'s clothes — the muted fill with no border
 * at rest, the accent ring while it's open — so a form reads as one set of
 * fields rather than a text input next to a bordered card.
 *
 * On web the native module renders nothing at all (it logs "DateTimePicker is
 * not supported on: web" and returns `null`), so there the field falls back to
 * the typed entry it replaced. That branch lives here, once, instead of
 * leaving a free-text date in every form.
 */
export function DateField({
  label,
  value,
  onChange,
  placeholder = 'Scegli la data',
  minimumDate,
  maximumDate,
  error,
  hint,
  accessibilityLabel,
  onClear,
}: DateFieldProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  // Web only: what's currently typed, which may not parse yet.
  const [draft, setDraft] = useState(value ? toDisplayDate(value) : '');

  if (Platform.OS === 'web') {
    return (
      <TextField
        label={label}
        placeholder="GG/MM/AAAA"
        value={draft}
        onChangeText={(text) => {
          setDraft(text);
          const iso = fromDisplayDate(text);
          if (iso) onChange(iso);
          else if (text.trim() === '') onClear?.();
        }}
        keyboardType="number-pad"
        maxLength={10}
        error={error}
        hint={hint}
      />
    );
  }

  const onPick = (event: DateTimePickerEvent, picked?: Date) => {
    // Android's dialog is one-shot and reports its own dismissal; iOS keeps
    // the inline picker on screen until the field is tapped again.
    if (Platform.OS !== 'ios') setOpen(false);
    if (event.type === 'dismissed' || !picked) return;
    onChange(toISODate(picked));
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
        accessibilityLabel={
          accessibilityLabel ?? (value ? `${label ?? 'Data'}: ${toDisplayDate(value)}` : placeholder)
        }
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((wasOpen) => !wasOpen)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.md,
          backgroundColor: open ? theme.colors.card : theme.colors.muted,
          // Transparent rather than absent, like TextField: the border is
          // always laid out, so the field doesn't grow by 2pt when it opens.
          borderWidth: theme.borderWidth.thick,
          borderColor: ringColor ?? 'transparent',
          borderRadius: theme.radius.base,
          paddingHorizontal: theme.spacing.lg,
          paddingVertical: theme.spacing.md,
        }}>
        <Text variant="body" tone={value ? 'default' : 'subtle'} style={{ flex: 1 }}>
          {value ? toDisplayDate(value) : placeholder}
        </Text>
        {onClear && value ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Togli la data${label ? ` (${label.toLowerCase()})` : ''}`}
            hitSlop={12}
            onPress={() => {
              setOpen(false);
              onClear();
            }}>
            <Icon name="close" size={16} color={theme.colors.textMuted} />
          </Pressable>
        ) : (
          <Icon name="calendar" size={18} color={open ? theme.colors.accent : theme.colors.textMuted} />
        )}
      </Pressable>

      {open ? (
        <DateTimePicker
          value={(value ? fromISODate(value) : null) ?? startOfDay(minimumDate ?? new Date())}
          mode="date"
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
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
