import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { EmptyState } from '@/components/ui/empty-state';
import { FadeIn } from '@/components/ui/fade-in';
import { LoadingState } from '@/components/ui/loading-state';
import { Text } from '@/components/ui/text';
import { FormSheetScaffold } from '@/components/layout/form-sheet-scaffold';
import { EMPTY } from '@/constants/copy';
import { ExamForm, type ExamFormHandle, type ExamFormSubmit } from '@/features/exams/exam-form';
import { addExam, getCourses } from '@/services/semester.service';
import type { Course, ISODate } from '@/types';

/** Also reachable pre-filled from an Aurey `add_exam` action card's "Modifica" — `courseId` there is already resolved to a real course. */
export default function AddExamScreen() {
  const { name, date, courseId } = useLocalSearchParams<{ name?: string; date?: ISODate; courseId?: string }>();
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [formValid, setFormValid] = useState(false);
  const formRef = useRef<ExamFormHandle>(null);

  useFocusEffect(
    useCallback(() => {
      getCourses().then(setCourses);
    }, []),
  );

  const handleSubmit = async (input: ExamFormSubmit) => {
    await addExam(input);
    router.back();
  };

  return (
    <FormSheetScaffold
      title="Aggiungi esame"
      onCancel={() => router.back()}
      onSave={() => formRef.current?.submit()}
      // Nome, data e corso: finché manca uno dei tre, Salva non è premibile.
      saveDisabled={courses === null || courses.length === 0 || !formValid}>
      <Text variant="body" tone="muted">
        Nome, data e corso. Da qui nascono gli argomenti e, a cascata, il piano.
      </Text>

      {courses === null ? (
        <LoadingState label="Carico i tuoi corsi…" fill={false} />
      ) : courses.length === 0 ? (
        <EmptyState
          compact
          title={EMPTY.courses.title}
          description={EMPTY.courses.description}
          actionLabel={EMPTY.courses.action}
          onAction={() => router.push('/add/course')}
        />
      ) : (
        <FadeIn>
          <ExamForm
            ref={formRef}
            courses={courses}
            initial={{ name, date, courseId }}
            onValidityChange={setFormValid}
            onSubmit={handleSubmit}
          />
        </FadeIn>
      )}
    </FormSheetScaffold>
  );
}
