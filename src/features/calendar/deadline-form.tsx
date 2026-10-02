import { forwardRef, useImperativeHandle, useState } from 'react';
import { View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { DateField } from '@/components/ui/date-field';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { useTheme } from '@/hooks/use-theme';
import type { Course, ISODate } from '@/types';

/**
 * Which field an error belongs to. It used to be one bare string rendered
 * under the date, so "Dai un titolo…" appeared beneath the wrong field and
 * put the red ring on the wrong one.
 */
type FieldError = { field: 'title' | 'date'; message: string } | null;

export type DeadlineFormSubmit = { title: string; date: ISODate; courseId?: string };

export type DeadlineFormHandle = { submit: () => void };

export type DeadlineFormProps = {
  courses: Course[];
  initial?: DeadlineFormSubmit;
  onSubmit: (input: DeadlineFormSubmit) => void;
};

/** Title, date and an optional course for a deadline (consegna, laboratorio…). */
export const DeadlineForm = forwardRef<DeadlineFormHandle, DeadlineFormProps>(function DeadlineForm(
  { courses, initial, onSubmit },
  ref,
) {
  const theme = useTheme();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [date, setDate] = useState<ISODate | null>(initial?.date ?? null);
  const [courseId, setCourseId] = useState<string | null>(initial?.courseId ?? null);
  const [error, setError] = useState<FieldError>(null);

  const submit = () => {
    if (!title.trim()) {
      setError({ field: 'title', message: 'Dai un titolo alla scadenza.' });
      return;
    }
    if (!date) {
      setError({ field: 'date', message: 'Scegli la data della scadenza.' });
      return;
    }

    onSubmit({ title: title.trim(), date, courseId: courseId ?? undefined });
    if (!initial) {
      setTitle('');
      setDate(null);
      setCourseId(null);
    }
    setError(null);
  };

  useImperativeHandle(ref, () => ({ submit }));

  return (
    <View style={{ gap: theme.spacing.md }}>
      <TextField
        label="Titolo"
        placeholder="Es. Consegna progetto di Reti"
        value={title}
        onChangeText={(text) => {
          setTitle(text);
          if (error?.field === 'title') setError(null);
        }}
        error={error?.field === 'title' ? error.message : null}
      />
      <DateField
        label="Data"
        value={date}
        onChange={(picked) => {
          setDate(picked);
          setError(null);
        }}
        accessibilityLabel="Scegli la data della scadenza"
        error={error?.field === 'date' ? error.message : null}
      />

      {courses.length > 0 ? (
        <View style={{ gap: theme.spacing.sm }}>
          <Text variant="label" tone="muted" style={{ textTransform: 'uppercase' }}>
            Corso (facoltativo)
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
            {courses.map((course) => (
              <Chip
                key={course.id}
                label={course.name}
                selected={courseId === course.id}
                onPress={() => setCourseId(courseId === course.id ? null : course.id)}
              />
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
});
