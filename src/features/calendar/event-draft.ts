import {
  dateRequirement,
  datedPreview,
  durationLabel,
  nameRequirement,
  type PreviewModel,
  type Requirement,
} from '@/features/add/add-logic';
import type { DeadlineInput } from '@/services/semester.service';
import type { LessonInput } from '@/services/lessons.service';
import type { TaskInput } from '@/services/tasks.service';
import type { ISODate, Weekday } from '@/types';
import { WEEKDAY_LABELS, isValidTime } from '@/utils/date';

/** The three things the calendar's "Aggiungi evento" / "Modifica" sheet can write. */
export type EventKind = 'scadenza' | 'lezione' | 'task';

/**
 * One draft for all three kinds, like the board's single component: switching
 * kind resets it, and each kind reads only the fields it owns.
 */
export type EventDraft = {
  kind: EventKind;
  title: string;
  date: ISODate | null;
  courseId: string | null;
  weekday: Weekday;
  start: string;
  end: string;
  room: string;
};

/** A lezione starts on the first course (the board pre-selects it); a scadenza's course is optional. */
export function emptyDraft(kind: EventKind, firstCourseId: string | null): EventDraft {
  return {
    kind,
    title: '',
    date: null,
    courseId: kind === 'lezione' ? firstCourseId : null,
    weekday: 1,
    start: '',
    end: '',
    room: '',
  };
}

export function eventRequirements(draft: EventDraft): Requirement[] {
  if (draft.kind === 'scadenza') {
    return [
      nameRequirement(draft.title, 'il titolo', 'Dai un titolo alla scadenza.'),
      dateRequirement(draft.date, 'Scegli la data della scadenza.'),
    ];
  }
  if (draft.kind === 'task') {
    return [
      nameRequirement(draft.title, 'cosa fare', 'Dai un nome al promemoria.'),
      dateRequirement(draft.date, 'Scegli la data del promemoria.'),
    ];
  }

  const hasStart = isValidTime(draft.start);
  const hasEnd = isValidTime(draft.end);
  const reversed = hasStart && hasEnd && draft.end <= draft.start;
  // The error for a missing course sits under the time block, as on the board.
  const time: Requirement = !(hasStart && hasEnd)
    ? { field: 'time', ok: false, missing: 'l’orario', message: 'Scegli l’ora di inizio e quella di fine.' }
    : reversed
      ? {
          field: 'time',
          ok: false,
          missing: 'un orario di fine valido',
          message: "L'orario di fine deve essere dopo quello di inizio.",
        }
      : { field: 'time', ok: true, missing: '', message: '' };
  return [
    {
      field: 'time',
      ok: draft.courseId !== null,
      missing: 'il corso',
      message: 'Aggiungi prima un corso a cui collegare la lezione.',
    },
    // Start and end each own a third of the ring, the course the other third.
    { ...time, done: (hasStart ? 1 : 0) + (hasEnd ? 1 : 0), of: 2 },
  ];
}

export function eventPreview(
  draft: EventDraft,
  courses: { id: string; name: string }[],
  today = new Date(),
): PreviewModel {
  const course = courses.find((item) => item.id === draft.courseId) ?? null;

  if (draft.kind === 'lezione') {
    const title = course?.name ?? '';
    const range = `${draft.start || '--:--'} – ${draft.end || '--:--'}`;
    const duration = durationLabel(draft.start, draft.end);
    return {
      tone: course ? 'accent' : 'neutral',
      tileMain: WEEKDAY_LABELS[draft.weekday].toUpperCase(),
      title: title || 'Scegli un corso',
      placeholder: title === '',
      sub: range + (draft.room.trim() ? ` · ${draft.room.trim()}` : ''),
      pill: duration || undefined,
      pillTone: 'accent',
    };
  }

  if (draft.kind === 'scadenza') {
    return datedPreview(
      {
        title: draft.title,
        date: draft.date,
        placeholder: 'Titolo della scadenza',
        label: 'Scadenza',
        courseName: course?.name ?? null,
      },
      today,
    );
  }

  return datedPreview(
    { title: draft.title, date: draft.date, placeholder: 'Cosa devi fare', label: 'Promemoria' },
    today,
  );
}

export function toDeadlineInput(draft: EventDraft): DeadlineInput {
  return { title: draft.title.trim(), date: draft.date as ISODate, courseId: draft.courseId ?? undefined };
}

export function toLessonInput(draft: EventDraft): LessonInput {
  return {
    courseId: draft.courseId as string,
    weekday: draft.weekday,
    startTime: draft.start.trim(),
    endTime: draft.end.trim(),
    location: draft.room.trim() || undefined,
  };
}

export function toTaskInput(draft: EventDraft): TaskInput {
  return { title: draft.title.trim(), date: draft.date as ISODate };
}
