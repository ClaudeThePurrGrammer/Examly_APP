import { router, useLocalSearchParams } from 'expo-router';
import { useRef } from 'react';

import { FormSheetScaffold } from '@/components/layout/form-sheet-scaffold';
import { Text } from '@/components/ui/text';
import { TaskForm, type TaskFormHandle, type TaskFormSubmit } from '@/features/calendar/task-form';
import { addTask } from '@/services/tasks.service';
import type { ISODate } from '@/types';

/** Also reachable pre-filled from an Aurey `create_reminder` action card's "Modifica". */
export default function AddTaskScreen() {
  const { title, date } = useLocalSearchParams<{ title?: string; date?: ISODate }>();
  const formRef = useRef<TaskFormHandle>(null);

  const handleSubmit = async (input: TaskFormSubmit) => {
    await addTask(input);
    router.back();
  };

  return (
    <FormSheetScaffold
      title="Aggiungi promemoria"
      onCancel={() => router.back()}
      onSave={() => formRef.current?.submit()}>
      <Text variant="body" tone="muted">
        Un impegno singolo con scadenza: consegna, laboratorio, ripasso fuori piano.
      </Text>
      <TaskForm ref={formRef} initial={title && date ? { title, date } : undefined} onSubmit={handleSubmit} />
    </FormSheetScaffold>
  );
}
