import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { FormSheetScaffold } from '@/components/layout/form-sheet-scaffold';
import { LoadingState } from '@/components/ui/loading-state';
import { DeadlineForm, type DeadlineFormHandle } from '@/features/calendar/deadline-form';
import { LessonForm, type LessonFormHandle } from '@/features/calendar/lesson-form';
import { TaskForm, type TaskFormHandle } from '@/features/calendar/task-form';
import { getLessons, updateLesson } from '@/services/lessons.service';
import { getCourses, getDeadlines, updateDeadline } from '@/services/semester.service';
import { getTasks, updateTask } from '@/services/tasks.service';
import type { Course, Deadline, Lesson, PersonalTask } from '@/types';

type EditableKind = 'scadenza' | 'lezione' | 'task';

const TITLES: Record<EditableKind, string> = {
  scadenza: 'Modifica scadenza',
  lezione: 'Modifica lezione',
  task: 'Modifica promemoria',
};

/**
 * Edits one calendar event by id — reached from the detail sheet's
 * "Modifica" action, mirroring how `exam/[examId]` and `topic/[topicId]`
 * fetch by id rather than relying on data the caller happened to have
 * loaded already.
 */
export default function EditCalendarEventScreen() {
  const { refId, kind } = useLocalSearchParams<{ refId: string; kind: EditableKind }>();

  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState<Course[]>([]);
  const [deadline, setDeadline] = useState<Deadline | null>(null);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [task, setTask] = useState<PersonalTask | null>(null);

  const deadlineRef = useRef<DeadlineFormHandle>(null);
  const lessonRef = useRef<LessonFormHandle>(null);
  const taskRef = useRef<TaskFormHandle>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const courseList = await getCourses();
    setCourses(courseList);

    if (kind === 'scadenza') {
      const deadlines = await getDeadlines();
      setDeadline(deadlines.find((item) => item.id === refId) ?? null);
    } else if (kind === 'lezione') {
      const lessons = await getLessons();
      setLesson(lessons.find((item) => item.id === refId) ?? null);
    } else if (kind === 'task') {
      const tasks = await getTasks();
      setTask(tasks.find((item) => item.id === refId) ?? null);
    }
    setLoading(false);
  }, [refId, kind]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const submit = () => {
    if (kind === 'scadenza') deadlineRef.current?.submit();
    else if (kind === 'lezione') lessonRef.current?.submit();
    else taskRef.current?.submit();
  };

  return (
    <FormSheetScaffold title={TITLES[kind] ?? 'Modifica'} onCancel={() => router.back()} onSave={submit}>
      {loading ? (
        <LoadingState label="Carico…" fill={false} />
      ) : kind === 'scadenza' && deadline ? (
        <DeadlineForm
          ref={deadlineRef}
          courses={courses}
          initial={{ title: deadline.title, date: deadline.date, courseId: deadline.courseId }}
          onSubmit={async (input) => {
            await updateDeadline(refId, input);
            router.back();
          }}
        />
      ) : kind === 'lezione' && lesson ? (
        <LessonForm
          ref={lessonRef}
          courses={courses}
          initial={{
            courseId: lesson.courseId,
            weekday: lesson.weekday,
            startTime: lesson.startTime,
            endTime: lesson.endTime,
            location: lesson.location,
          }}
          onSubmit={async (input) => {
            await updateLesson(refId, input);
            router.back();
          }}
        />
      ) : kind === 'task' && task ? (
        <TaskForm
          ref={taskRef}
          initial={{ title: task.title, date: task.date }}
          onSubmit={async (input) => {
            await updateTask(refId, input);
            router.back();
          }}
        />
      ) : null}
    </FormSheetScaffold>
  );
}
