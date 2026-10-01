import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { FormSheetScaffold } from '@/components/layout/form-sheet-scaffold';
import { LoadingState } from '@/components/ui/loading-state';
import { Text } from '@/components/ui/text';
import { TopicForm, type TopicFormHandle, type TopicFormSubmit } from '@/features/exams/topic-form';
import { getExams } from '@/services/semester.service';
import { addTopic } from '@/services/topics.service';
import type { Exam } from '@/types';

/** Also reachable pre-filled from an Aurey `add_topic` action card's "Modifica". */
export default function AddTopicScreen() {
  const { examId, title } = useLocalSearchParams<{ examId?: string; title?: string }>();
  const [exams, setExams] = useState<Exam[] | null>(null);
  const formRef = useRef<TopicFormHandle>(null);

  useFocusEffect(
    useCallback(() => {
      getExams().then(setExams);
    }, []),
  );

  const handleSubmit = async (input: TopicFormSubmit) => {
    await addTopic(input);
    router.back();
  };

  return (
    <FormSheetScaffold
      title="Aggiungi argomento"
      onCancel={() => router.back()}
      onSave={() => formRef.current?.submit()}
      saveDisabled={exams === null || exams.length === 0}>
      <Text variant="body" tone="muted">
        Un argomento in più da tracciare separatamente dentro un esame già esistente.
      </Text>

      {exams === null ? (
        <LoadingState label="Carico i tuoi esami…" fill={false} />
      ) : (
        <TopicForm
          ref={formRef}
          exams={exams}
          initial={{ examId, title }}
          onSubmit={handleSubmit}
        />
      )}
    </FormSheetScaffold>
  );
}
