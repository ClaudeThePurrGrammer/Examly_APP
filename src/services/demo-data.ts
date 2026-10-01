import type { Course, Deadline, Exam, Lesson, PersonalTask, SemesterSetup, StudyPreferences, Topic } from '@/types';
import { addDays, toISODate } from '@/utils/date';

/**
 * Demo semester used as a fallback when the student skips data entry during
 * onboarding. Dates are generated relative to today so the demo never goes
 * stale: an exam is always genuinely upcoming, never in the past.
 */

export const DEMO_COURSES: Course[] = [
  { id: 'corso-prog2', name: 'Programmazione II' },
  { id: 'corso-analisi2', name: 'Analisi Matematica II' },
  { id: 'corso-reti', name: 'Reti di Calcolatori' },
];

export function buildDemoExams(today = new Date()): Exam[] {
  return [
    {
      id: 'esame-prog2',
      name: 'Programmazione II',
      courseId: 'corso-prog2',
      date: toISODate(addDays(today, 12)),
      credits: 9,
      topicIds: [],
    },
    {
      id: 'esame-analisi2',
      name: 'Analisi Matematica II',
      courseId: 'corso-analisi2',
      date: toISODate(addDays(today, 26)),
      credits: 12,
      topicIds: [],
    },
    {
      id: 'esame-reti',
      name: 'Reti di Calcolatori',
      courseId: 'corso-reti',
      date: toISODate(addDays(today, 41)),
      credits: 6,
      topicIds: [],
    },
  ];
}

export function buildDemoDeadlines(today = new Date()): Deadline[] {
  return [
    {
      id: 'scadenza-progetto-reti',
      title: 'Consegna progetto di Reti',
      date: toISODate(addDays(today, 5)),
      courseId: 'corso-reti',
    },
    {
      id: 'scadenza-lab-prog2',
      title: 'Laboratorio 4 — Collections',
      date: toISODate(addDays(today, 8)),
      courseId: 'corso-prog2',
    },
  ];
}

/**
 * Demo topics with real, uneven mastery: the exam closest in time
 * (Programmazione II) is genuinely furthest along, the farthest exam
 * (Reti) is barely started — the way a real semester actually looks.
 */
export function buildDemoTopics(): Topic[] {
  const topic = (examId: string, title: string, weight: number, mastery: Topic['mastery']): Topic => ({
    id: `argomento-demo-${examId}-${title}`,
    examId,
    title,
    weight,
    mastery,
    notes: '',
  });

  return [
    topic('esame-prog2', 'Collections di Java', 0.3, 2),
    topic('esame-prog2', 'Ricorsione', 0.2, 4),
    topic('esame-prog2', 'Thread e concorrenza', 0.25, 3),
    topic('esame-prog2', 'Metodi e classi generiche', 0.25, 3),

    topic('esame-analisi2', 'Integrali multipli', 0.3, 1),
    topic('esame-analisi2', 'Serie di Fourier', 0.25, 0),
    topic('esame-analisi2', 'Equazioni differenziali', 0.25, 1),
    topic('esame-analisi2', 'Funzioni di più variabili', 0.2, 1),

    topic('esame-reti', 'Modello OSI', 0.25, 1),
    topic('esame-reti', 'TCP/IP', 0.3, 0),
    topic('esame-reti', 'Routing', 0.25, 0),
    topic('esame-reti', 'Sicurezza di rete', 0.2, 0),
  ];
}

/** Two lectures a week per course — enough for the calendar to feel like a real timetable. */
export function buildDemoLessons(): Lesson[] {
  return [
    { id: 'lezione-prog2-lun', courseId: 'corso-prog2', weekday: 1, startTime: '09:00', endTime: '11:00', location: 'Aula A1' },
    { id: 'lezione-prog2-mer', courseId: 'corso-prog2', weekday: 3, startTime: '09:00', endTime: '11:00', location: 'Aula A1' },
    { id: 'lezione-analisi2-mar', courseId: 'corso-analisi2', weekday: 2, startTime: '11:00', endTime: '13:00', location: 'Aula B2' },
    { id: 'lezione-analisi2-gio', courseId: 'corso-analisi2', weekday: 4, startTime: '11:00', endTime: '13:00', location: 'Aula B2' },
    { id: 'lezione-reti-ven', courseId: 'corso-reti', weekday: 5, startTime: '14:00', endTime: '16:00', location: 'Aula C1' },
  ];
}

export function buildDemoTasks(today = new Date()): PersonalTask[] {
  return [
    { id: 'task-demo-libri', title: 'Ritirare i libri in biblioteca', date: toISODate(addDays(today, 3)), done: false },
    { id: 'task-demo-appello', title: "Iscriversi all'appello di Reti", date: toISODate(addDays(today, 10)), done: false },
  ];
}

export function buildDemoSemester(today = new Date()): SemesterSetup {
  return {
    profile: { name: 'Studente', university: 'La tua università', degree: 'Il tuo corso di studi' },
    courses: DEMO_COURSES,
    exams: buildDemoExams(today),
    deadlines: buildDemoDeadlines(today),
  };
}

/** Sensible defaults when the student skips the "come studi" step. */
export const DEFAULT_PREFERENCES: StudyPreferences = {
  dailyMinutes: 120,
  preferredDays: [1, 2, 3, 4, 5],
  targetDate: null,
  priority: 'equilibrio',
};
