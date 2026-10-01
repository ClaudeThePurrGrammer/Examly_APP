import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { useTheme } from '@/hooks/use-theme';
import type { Course, ISODate } from '@/types';
import { fromISODate, toDisplayDate, toISODate } from '@/utils/date';

export type ExamFormSubmit = { name: string; date: ISODate; courseId: string };

export type ExamFormHandle = { submit: () => void };

export type ExamFormProps = {
  courses: Course[];
  /** Fires whenever "is this form complete?" changes, so the owner's Salva can follow it. */
  onValidityChange?: (valid: boolean) => void;
  /** Pre-fills the form — e.g. from an Aurey `add_exam` action card's "Modifica". `date` here is ISO, like `ExamFormSubmit`. */
  initial?: Partial<ExamFormSubmit>;
  onSubmit: (input: ExamFormSubmit) => void;
};

/**
 * Name, date and course fields for creating an exam. Shared by onboarding's
 * "Aggiungi il tuo semestre" step and the "Aggiungi esame" sheet — one form,
 * one set of validation messages, two entry points. The submit trigger lives
 * outside the form (a "Salva" bar button, onboarding's own CTA) via this
 * imperative handle, not an inline button here.
 */
/** Midnight today — an exam can be today, never in the past. */
function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export const ExamForm = forwardRef<ExamFormHandle, ExamFormProps>(function ExamForm(
  { courses, initial, onSubmit, onValidityChange },
  ref,
) {
  const theme = useTheme();
  const [name, setName] = useState(initial?.name ?? '');
  const [date, setDate] = useState<ISODate | null>(initial?.date ?? null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [courseId, setCourseId] = useState<string | null>(initial?.courseId ?? null);
  const [error, setError] = useState<string | null>(null);

  const selectedCourse = courseId ?? courses[0]?.id ?? null;

  // The date can only come from the picker now, so "complete" is simply:
  // all three present. No format to get wrong.
  const valid = name.trim().length > 0 && date !== null && selectedCourse !== null;

  useEffect(() => {
    onValidityChange?.(valid);
  }, [valid, onValidityChange]);

  const onPickDate = (event: DateTimePickerEvent, picked?: Date) => {
    // Android's dialog is one-shot and reports its own dismissal.
    if (Platform.OS !== 'ios') setPickerOpen(false);
    if (event.type === 'dismissed' || !picked) return;
    setDate(toISODate(picked));
    setError(null);
  };

  const submit = () => {
    if (!name.trim()) {
      setError('Dai un nome all’esame.');
      return;
    }
    if (!date) {
      setError('Scegli la data dell’esame.');
      return;
    }
    if (!selectedCourse) {
      setError('Aggiungi prima un corso a cui collegare l’esame.');
      return;
    }

    onSubmit({ name: name.trim(), date, courseId: selectedCourse });
    setName('');
    setDate(null);
    setError(null);
  };

  useImperativeHandle(ref, () => ({ submit }));

  return (
    <View style={{ gap: theme.spacing.md }}>
      <TextField
        label="Nome dell'esame"
        placeholder="Es. Programmazione II"
        value={name}
        onChangeText={setName}
      />
      {/* Native picker instead of free text: no invalid dates to validate,
          and nothing before today to choose. */}
      <View style={{ gap: theme.spacing.sm }}>
        <Text variant="label" tone="muted" style={{ textTransform: 'uppercase' }}>
          Data
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={date ? `Data dell'esame: ${toDisplayDate(date)}` : 'Scegli la data dell’esame'}
          onPress={() => setPickerOpen((open) => !open)}
          // Same shape as `TextField`: filled at rest, accent ring while the
          // picker is open. It sits directly under the name field, so any
          // difference between the two reads as one of them being broken.
          style={({ pressed }) => ({
            backgroundColor: pickerOpen || pressed ? theme.colors.card : theme.colors.muted,
            borderWidth: theme.borderWidth.thick,
            borderColor: error
              ? theme.colors.danger
              : pickerOpen
                ? theme.colors.accent
                : 'transparent',
            borderRadius: theme.radius.base,
            paddingHorizontal: theme.spacing.lg,
            paddingVertical: theme.spacing.md,
          })}>
          <Text variant="body" tone={date ? 'default' : 'subtle'}>
            {date ? toDisplayDate(date) : 'Scegli la data'}
          </Text>
        </Pressable>

        {pickerOpen ? (
          <DateTimePicker
            value={(date ? fromISODate(date) : null) ?? startOfToday()}
            mode="date"
            minimumDate={startOfToday()}
            display={Platform.OS === 'ios' ? 'inline' : 'default'}
            accentColor={theme.colors.accent}
            onChange={onPickDate}
          />
        ) : null}

        {error ? (
          <Text variant="caption" style={{ color: theme.colors.danger }}>
            {error}
          </Text>
        ) : null}
      </View>

      {courses.length > 0 ? (
        <View style={{ gap: theme.spacing.sm }}>
          <Text variant="label" tone="muted">
            CORSO
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
            {courses.map((course) => (
              <Chip
                key={course.id}
                label={course.name}
                selected={selectedCourse === course.id}
                onPress={() => setCourseId(course.id)}
              />
            ))}
          </View>
        </View>
      ) : (
        <Text variant="caption" tone="subtle">
          Aggiungi prima un corso per poter collegare l'esame.
        </Text>
      )}
    </View>
  );
});
