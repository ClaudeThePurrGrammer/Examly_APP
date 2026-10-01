import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { Text } from '@/components/ui/text';
import {
  DeadlineForm,
  type DeadlineFormHandle,
  type DeadlineFormSubmit,
} from '@/features/calendar/deadline-form';
import { LessonForm, type LessonFormHandle, type LessonFormSubmit } from '@/features/calendar/lesson-form';
import { TaskForm, type TaskFormHandle, type TaskFormSubmit } from '@/features/calendar/task-form';
import { useTheme } from '@/hooks/use-theme';
import type { Course } from '@/types';

export type CreatableKind = 'scadenza' | 'lezione' | 'task';

export type EventFormHandle = { submit: () => void };

export type EventFormProps = {
  courses: Course[];
  onCreateDeadline: (input: DeadlineFormSubmit) => void;
  onCreateLesson: (input: LessonFormSubmit) => void;
  onCreateTask: (input: TaskFormSubmit) => void;
};

const KIND_OPTIONS: { value: CreatableKind; label: string }[] = [
  { value: 'scadenza', label: 'Scadenza' },
  { value: 'lezione', label: 'Lezione' },
  { value: 'task', label: 'Promemoria' },
];

/**
 * "Aggiungi evento": a kind picker plus whichever field group applies.
 * Esami and sessioni di studio aren't creatable here — esami already have
 * their own flow (Esami → "+"), sessioni are derived, not stored. `submit`
 * forwards to whichever sub-form is currently showing, so the sheet's one
 * "Salva" button always does the right thing.
 */
export const EventForm = forwardRef<EventFormHandle, EventFormProps>(function EventForm(
  { courses, onCreateDeadline, onCreateLesson, onCreateTask },
  ref,
) {
  const theme = useTheme();
  const [kind, setKind] = useState<CreatableKind>('scadenza');

  const deadlineRef = useRef<DeadlineFormHandle>(null);
  const lessonRef = useRef<LessonFormHandle>(null);
  const taskRef = useRef<TaskFormHandle>(null);

  useImperativeHandle(ref, () => ({
    submit: () => {
      if (kind === 'scadenza') deadlineRef.current?.submit();
      else if (kind === 'lezione') lessonRef.current?.submit();
      else taskRef.current?.submit();
    },
  }));

  return (
    <View style={{ gap: theme.spacing.lg }}>
      <View style={{ gap: theme.spacing.sm }}>
        <Text variant="label" tone="muted">
          TIPO DI EVENTO
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
          {KIND_OPTIONS.map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              selected={kind === option.value}
              onPress={() => setKind(option.value)}
            />
          ))}
        </View>
      </View>

      {kind === 'scadenza' ? (
        <DeadlineForm ref={deadlineRef} courses={courses} onSubmit={onCreateDeadline} />
      ) : kind === 'lezione' ? (
        <LessonForm ref={lessonRef} courses={courses} onSubmit={onCreateLesson} />
      ) : (
        <TaskForm ref={taskRef} onSubmit={onCreateTask} />
      )}
    </View>
  );
});
