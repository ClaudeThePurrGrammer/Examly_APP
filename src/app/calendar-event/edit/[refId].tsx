import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { LoadingState } from '@/components/ui/loading-state';
import { ADD } from '@/constants/copy';
import { AddSheet } from '@/features/add/add-sheet';
import { CalendarEventSheet } from '@/features/calendar/calendar-event-sheet';
import {
  emptyDraft,
  toDeadlineInput,
  toLessonInput,
  toTaskInput,
  type EventDraft,
  type EventKind,
} from '@/features/calendar/event-draft';
import { getLessons, updateLesson } from '@/services/lessons.service';
import { getCourses, getDeadlines, updateDeadline } from '@/services/semester.service';
import { getTasks, updateTask } from '@/services/tasks.service';
import type { Course } from '@/types';

type LoadState =
  { status: 'loading' } | { status: 'missing' } | { status: 'ready'; draft: EventDraft; courses: Course[] };

/**
 * Edits one calendar event by id — reached from the detail sheet's
 * "Modifica" action, mirroring how `exam/[examId]` and `topic/[topicId]`
 * fetch by id rather than relying on data the caller happened to have
 * loaded already.
 */
export default function EditCalendarEventScreen() {
  const { refId, kind } = useLocalSearchParams<{ refId: string; kind: EventKind }>();
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  const load = useCallback(async () => {
    const courses = await getCourses();
    let draft: EventDraft | null = null;

    if (kind === 'scadenza') {
      const item = (await getDeadlines()).find((deadline) => deadline.id === refId);
      if (item)
        draft = {
          ...emptyDraft('scadenza', null),
          title: item.title,
          date: item.date,
          courseId: item.courseId ?? null,
        };
    } else if (kind === 'lezione') {
      const item = (await getLessons()).find((lesson) => lesson.id === refId);
      if (item) {
        draft = {
          ...emptyDraft('lezione', item.courseId),
          weekday: item.weekday,
          start: item.startTime,
          end: item.endTime,
          room: item.location ?? '',
        };
      }
    } else if (kind === 'task') {
      const item = (await getTasks()).find((task) => task.id === refId);
      if (item) draft = { ...emptyDraft('task', null), title: item.title, date: item.date };
    }

    // The draft is built once. A later reload (the screen regaining focus) only
    // refreshes the courses, so edits not yet saved are never overwritten.
    setState((previous) => {
      if (previous.status === 'ready') return { ...previous, courses };
      return draft ? { status: 'ready', draft, courses } : { status: 'missing' };
    });
  }, [refId, kind]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const cancel = () => router.back();

  if (state.status === 'loading') {
    return (
      <AddSheet eyebrow={ADD.edit.eyebrow} title={ADD.edit.loadingTitle} compactTitle onCancel={cancel}>
        <LoadingState label={ADD.edit.loading} fill={false} />
      </AddSheet>
    );
  }

  if (state.status === 'missing') {
    return (
      <AddSheet
        eyebrow={ADD.edit.eyebrow}
        title={ADD.edit.notFound.title}
        compactTitle
        intro={ADD.edit.notFound.description}
        onCancel={cancel}
        footer={{ label: ADD.edit.notFound.cta, active: true, onPress: cancel }}>
        {null}
      </AddSheet>
    );
  }

  return (
    <CalendarEventSheet
      // One sheet per event: its draft lives in the sheet and survives reloads.
      key={`${kind}-${refId}`}
      mode="edit"
      courses={state.courses}
      initial={state.draft}
      onCancel={cancel}
      onClose={cancel}
      onSave={async (draft) => {
        if (draft.kind === 'scadenza') await updateDeadline(refId, toDeadlineInput(draft));
        else if (draft.kind === 'lezione') await updateLesson(refId, toLessonInput(draft));
        else await updateTask(refId, toTaskInput(draft));
      }}
    />
  );
}
