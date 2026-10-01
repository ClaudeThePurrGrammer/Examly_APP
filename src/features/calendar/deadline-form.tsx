import { forwardRef, useImperativeHandle, useState } from 'react';
import { View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { useTheme } from '@/hooks/use-theme';
import type { Course, ISODate } from '@/types';
import { fromDisplayDate, toDisplayDate } from '@/utils/date';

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
  const [date, setDate] = useState(initial ? toDisplayDate(initial.date) : '');
  const [courseId, setCourseId] = useState<string | null>(initial?.courseId ?? null);
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (!title.trim()) {
      setError('Dai un titolo alla scadenza.');
      return;
    }
    const iso = fromDisplayDate(date);
    if (!iso) {
      setError('Data non valida. Usa il formato GG/MM/AAAA.');
      return;
    }

    onSubmit({ title: title.trim(), date: iso, courseId: courseId ?? undefined });
    if (!initial) {
      setTitle('');
      setDate('');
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
        onChangeText={setTitle}
      />
      <TextField
        label="Data"
        placeholder="GG/MM/AAAA"
        value={date}
        onChangeText={setDate}
        keyboardType="number-pad"
        maxLength={10}
        error={error}
      />

      {courses.length > 0 ? (
        <View style={{ gap: theme.spacing.sm }}>
          <Text variant="label" tone="muted">
            CORSO (FACOLTATIVO)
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
