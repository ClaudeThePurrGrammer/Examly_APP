import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { LoadingState } from '@/components/ui/loading-state';
import { ADD } from '@/constants/copy';
import { AddSheet } from '@/features/add/add-sheet';
import { CalendarEventSheet } from '@/features/calendar/calendar-event-sheet';
import { toDeadlineInput, toLessonInput, toTaskInput } from '@/features/calendar/event-draft';
import { addLesson } from '@/services/lessons.service';
import { addDeadline, getCourses } from '@/services/semester.service';
import { addTask } from '@/services/tasks.service';
import type { Course } from '@/types';

export default function CreateCalendarEventScreen() {
  // `null` until the courses arrive: a lesson pre-selects the first one, so the
  // sheet is not drawn before they are known.
  const [courses, setCourses] = useState<Course[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      getCourses().then(setCourses);
    }, []),
  );

  if (courses === null) {
    return (
      <AddSheet eyebrow={ADD.event.eyebrow} title={ADD.event.title} onCancel={() => router.back()}>
        <LoadingState label={ADD.edit.loading} fill={false} />
      </AddSheet>
    );
  }

  return (
    <CalendarEventSheet
      mode="create"
      courses={courses}
      onCancel={() => router.back()}
      onClose={() => router.back()}
      onSave={async (draft) => {
        if (draft.kind === 'scadenza') await addDeadline(toDeadlineInput(draft));
        else if (draft.kind === 'lezione') await addLesson(toLessonInput(draft));
        else await addTask(toTaskInput(draft));
      }}
    />
  );
}
