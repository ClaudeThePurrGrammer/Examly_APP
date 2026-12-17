import { queueProfilePush } from '@/services/profile-sync.service';
import { StorageKeys, readJSON, updateJSON, writeJSON } from '@/services/storage';
import type { Course, Deadline, Exam, ISODate, SemesterSetup, StudentProfile } from '@/types';

/** Reads and writes the semester the student is tracking. */

const EMPTY_PROFILE: StudentProfile = { name: '', university: '', degree: '' };

export async function getProfile(): Promise<StudentProfile> {
  return readJSON(StorageKeys.profile, EMPTY_PROFILE);
}

export async function saveProfile(profile: StudentProfile): Promise<void> {
  await writeJSON(StorageKeys.profile, profile);
  queueProfilePush();
}

export async function getCourses(): Promise<Course[]> {
  return readJSON<Course[]>(StorageKeys.courses, []);
}

export async function getExams(): Promise<Exam[]> {
  return readJSON<Exam[]>(StorageKeys.exams, []);
}

export async function getDeadlines(): Promise<Deadline[]> {
  return readJSON<Deadline[]>(StorageKeys.deadlines, []);
}

export async function getSemester(): Promise<SemesterSetup> {
  const [profile, courses, exams, deadlines] = await Promise.all([
    getProfile(),
    getCourses(),
    getExams(),
    getDeadlines(),
  ]);

  return { profile, courses, exams, deadlines };
}

/** Replaces the whole semester. Used at the end of onboarding. */
export async function saveSemester(setup: SemesterSetup): Promise<void> {
  await Promise.all([
    writeJSON(StorageKeys.profile, setup.profile),
    writeJSON(StorageKeys.courses, setup.courses),
    writeJSON(StorageKeys.exams, setup.exams),
    writeJSON(StorageKeys.deadlines, setup.deadlines),
  ]);
}

/** True when there is nothing to plan yet — drives the Home empty state. */
export async function isSemesterEmpty(): Promise<boolean> {
  const [courses, exams] = await Promise.all([getCourses(), getExams()]);
  return courses.length === 0 && exams.length === 0;
}

let counter = 0;
const nextId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${counter++}`;

/** Adds one course to the semester already on disk. */
export async function addCourse(name: string): Promise<Course> {
  const course: Course = { id: nextId('corso'), name: name.trim() };
  await updateJSON<Course[]>(StorageKeys.courses, [], (courses) => [...courses, course]);
  return course;
}

export type AddExamInput = { name: string; courseId: string; date: ISODate; credits?: number };

/** Adds one exam to the semester already on disk. Topics are not created here. */
export async function addExam(input: AddExamInput): Promise<Exam> {
  const exam: Exam = { id: nextId('esame'), topicIds: [], ...input };
  await updateJSON<Exam[]>(StorageKeys.exams, [], (exams) => [...exams, exam]);
  return exam;
}

export type DeadlineInput = { title: string; date: ISODate; courseId?: string };

export async function addDeadline(input: DeadlineInput): Promise<Deadline> {
  const deadline: Deadline = { id: nextId('scadenza'), ...input };
  await updateJSON<Deadline[]>(StorageKeys.deadlines, [], (deadlines) => [...deadlines, deadline]);
  return deadline;
}

export async function updateDeadline(id: string, input: DeadlineInput): Promise<void> {
  await updateJSON<Deadline[]>(StorageKeys.deadlines, [], (deadlines) =>
    deadlines.map((deadline) => (deadline.id === id ? { id, ...input } : deadline)),
  );
}

export async function removeDeadline(id: string): Promise<void> {
  await updateJSON<Deadline[]>(StorageKeys.deadlines, [], (deadlines) =>
    deadlines.filter((deadline) => deadline.id !== id),
  );
}
