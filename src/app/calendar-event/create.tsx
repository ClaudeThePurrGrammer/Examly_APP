import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { FormSheetScaffold } from '@/components/layout/form-sheet-scaffold';
import { EventForm, type EventFormHandle } from '@/features/calendar/event-form';
import { addLesson } from '@/services/lessons.service';
import { addDeadline, getCourses } from '@/services/semester.service';
import { addTask } from '@/services/tasks.service';
import type { Course } from '@/types';

export default function CreateCalendarEventScreen() {
  const [courses, setCourses] = useState<Course[]>([]);
  const formRef = useRef<EventFormHandle>(null);

  useFocusEffect(
    useCallback(() => {
      getCourses().then(setCourses);
    }, []),
  );

  return (
    <FormSheetScaffold
      title="Aggiungi evento"
      onCancel={() => router.back()}
      onSave={() => formRef.current?.submit()}>
      <EventForm
        ref={formRef}
        courses={courses}
        onCreateDeadline={async (input) => {
          await addDeadline(input);
          router.back();
        }}
        onCreateLesson={async (input) => {
          await addLesson(input);
          router.back();
        }}
        onCreateTask={async (input) => {
          await addTask(input);
          router.back();
        }}
      />
    </FormSheetScaffold>
  );
}
