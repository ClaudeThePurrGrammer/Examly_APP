import { forwardRef, useImperativeHandle, useState } from 'react';
import { View } from 'react-native';

import { TextField } from '@/components/ui/text-field';
import { useTheme } from '@/hooks/use-theme';
import type { ISODate } from '@/types';
import { fromDisplayDate, toDisplayDate } from '@/utils/date';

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
  const [date, setDate] = useState(initial ? toDisplayDate(initial.date) : '');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (!title.trim()) {
      setError('Dai un nome al promemoria.');
      return;
    }
    const iso = fromDisplayDate(date);
    if (!iso) {
      setError('Data non valida. Usa il formato GG/MM/AAAA.');
      return;
    }

    onSubmit({ title: title.trim(), date: iso });
    if (!initial) {
      setTitle('');
      setDate('');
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
    </View>
  );
});
