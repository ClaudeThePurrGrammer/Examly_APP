import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import { EMPTY_SETUP, INITIAL_PREFERENCES } from '@/services/onboarding.service';
import type { Course, Deadline, Exam, SemesterSetup, StudyPreferences } from '@/types';

/**
 * Draft state for the onboarding flow.
 *
 * Nothing is persisted until the last step: the student can go back and forth
 * between the screens without leaving half a semester on disk.
 */

type OnboardingValue = {
  setup: SemesterSetup;
  preferences: StudyPreferences;
  setProfileField: (field: keyof SemesterSetup['profile'], value: string) => void;
  addCourse: (name: string) => void;
  removeCourse: (id: string) => void;
  addExam: (exam: Omit<Exam, 'id' | 'topicIds'>) => void;
  removeExam: (id: string) => void;
  addDeadline: (deadline: Omit<Deadline, 'id'>) => void;
  removeDeadline: (id: string) => void;
  setPreferences: (update: Partial<StudyPreferences>) => void;
};

const OnboardingContext = createContext<OnboardingValue | null>(null);

let counter = 0;
const nextId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${counter++}`;

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [setup, setSetup] = useState<SemesterSetup>(EMPTY_SETUP);
  const [preferences, setPreferencesState] = useState<StudyPreferences>(INITIAL_PREFERENCES);

  const value = useMemo<OnboardingValue>(
    () => ({
      setup,
      preferences,

      setProfileField: (field, fieldValue) =>
        setSetup((current) => ({
          ...current,
          profile: { ...current.profile, [field]: fieldValue },
        })),

      addCourse: (name) =>
        setSetup((current) => {
          const course: Course = { id: nextId('corso'), name: name.trim() };
          return { ...current, courses: [...current.courses, course] };
        }),

      removeCourse: (id) =>
        setSetup((current) => {
          // Data integrity: a course that still has exams is never removed, and its exams are never
          // deleted behind the student's back. The screen explains it; this is the safety net.
          if (current.exams.some((exam) => exam.courseId === id)) return current;
          return {
            ...current,
            courses: current.courses.filter((course) => course.id !== id),
            deadlines: current.deadlines.map((deadline) =>
              deadline.courseId === id ? { ...deadline, courseId: undefined } : deadline,
            ),
          };
        }),

      addExam: (exam) =>
        setSetup((current) => ({
          ...current,
          exams: [...current.exams, { ...exam, id: nextId('esame'), topicIds: [] }],
        })),

      removeExam: (id) =>
        setSetup((current) => ({
          ...current,
          exams: current.exams.filter((exam) => exam.id !== id),
        })),

      addDeadline: (deadline) =>
        setSetup((current) => ({
          ...current,
          deadlines: [...current.deadlines, { ...deadline, id: nextId('scadenza') }],
        })),

      removeDeadline: (id) =>
        setSetup((current) => ({
          ...current,
          deadlines: current.deadlines.filter((deadline) => deadline.id !== id),
        })),

      setPreferences: (update) => setPreferencesState((current) => ({ ...current, ...update })),
    }),
    [setup, preferences],
  );

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding(): OnboardingValue {
  const value = useContext(OnboardingContext);
  if (!value) throw new Error('useOnboarding deve stare dentro OnboardingProvider');
  return value;
}
