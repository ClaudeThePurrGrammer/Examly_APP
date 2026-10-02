import { forwardRef, useImperativeHandle, useState } from 'react';
import { View } from 'react-native';

import { DateField } from '@/components/ui/date-field';
import { TextField } from '@/components/ui/text-field';
import { useTheme } from '@/hooks/use-theme';
import type { ISODate } from '@/types';

/**
 * Which field an error belongs to. It used to be one bare string rendered
 * under the date, so "Dai un titolo…" appeared beneath the wrong field and
 * put the red ring on the wrong one.
 */
type FieldError = { field: 'title' | 'date'; message: string } | null;

export type TaskFormSubmit = { title: string; date: ISODate };

export type TaskFormHandle = { submit: () => void };

export type TaskFormProps = {
  initial?: TaskFormSubmit;
  onSubmit: (input: TaskFormSubmit) => void;
};

/** Title + date for a personal reminder. Shared by "Aggiungi promemoria" and the calendar's event sheet. */
export const TaskForm = forwardRef<TaskFormHandle, TaskFormProps>(function TaskForm(
  { initial, onSubmit },
  ref,
) {
  const theme = useTheme();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [date, setDate] = useState<ISODate | null>(initial?.date ?? null);
  const [error, setError] = useState<FieldError>(null);

  const submit = () => {
    if (!title.trim()) {
      setError({ field: 'title', message: 'Dai un nome al promemoria.' });
      return;
    }
    if (!date) {
      setError({ field: 'date', message: 'Scegli la data del promemoria.' });
      return;
    }

    onSubmit({ title: title.trim(), date });
    if (!initial) {
      setTitle('');
      setDate(null);
    }
    setError(null);
  };

  useImperativeHandle(ref, () => ({ submit }));

  return (
    <View style={{ gap: theme.spacing.md }}>
      <TextField
        label="Cosa devi fare"
        placeholder="Es. Ritirare i libri in biblioteca"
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
        accessibilityLabel="Scegli la data del promemoria"
        error={error?.field === 'date' ? error.message : null}
      />
    </View>
  );
});
