import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { LoadingState } from '@/components/ui/loading-state';
import { ADD } from '@/constants/copy';
import {
  helperLine,
  knownId,
  nameRequirement,
  summarize,
  textParam,
  topicPreview,
  type PreviewModel,
} from '@/features/add/add-logic';
import { AddDisc, AddRing, PreviewSlot } from '@/features/add/add-parts';
import { AddSheet, ChainScene, DoneScreen } from '@/features/add/add-sheet';
import { useAddGate } from '@/features/add/use-add-gate';
import { TopicFields, type TopicDraft } from '@/features/exams/topic-form';
import { getExams } from '@/services/semester.service';
import { addTopic } from '@/services/topics.service';
import type { Exam } from '@/types';

/** Also reachable pre-filled from an Aurey `add_topic` action card's "Modifica", and from "Aggiungi argomenti" after saving an exam. */
export default function AddTopicScreen() {
  const params = useLocalSearchParams<{ examId?: string; title?: string }>();
  const [exams, setExams] = useState<Exam[] | null>(null);
  const [draft, setDraft] = useState<TopicDraft>({
    title: textParam(params.title),
    examId: params.examId ?? null,
  });
  const [saved, setSaved] = useState<PreviewModel | null>(null);
  // Bumps on "Aggiungine un altro" so the fields replay their entrance.
  const [round, setRound] = useState(0);
  const gate = useAddGate();

  useFocusEffect(
    useCallback(() => {
      getExams().then(setExams);
    }, []),
  );

  const cancel = () => router.back();

  if (exams === null) {
    return (
      <AddSheet eyebrow={ADD.topic.eyebrow} title={ADD.topic.title} intro={ADD.topic.intro} onCancel={cancel}>
        <LoadingState label="Carico i tuoi esami…" fill={false} />
      </AddSheet>
    );
  }

  // An argomento hangs from an exam: with none, the sheet says where to start.
  if (exams.length === 0) {
    return (
      <AddSheet
        eyebrow={ADD.topic.eyebrow}
        title={ADD.topic.title}
        intro={ADD.topic.intro}
        badge={<AddDisc icon="topic" />}
        onCancel={cancel}
        footer={{ label: ADD.noExams.cta, active: true, onPress: () => router.replace('/add/exam') }}>
        <ChainScene
          activeIndex={1}
          heading={ADD.noExams.title}
          text={ADD.noExams.description}
          nodes={[
            { icon: 'course', ...ADD.chain.course },
            { icon: 'exam', ...ADD.chain.exam },
            { icon: 'topic', ...ADD.chain.topic },
          ]}
        />
      </AddSheet>
    );
  }

  const examId =
    knownId(
      draft.examId,
      exams.map((exam) => exam.id),
    ) ?? exams[0].id;
  const examName = exams.find((exam) => exam.id === examId)?.name ?? null;
  const summary = summarize([nameRequirement(draft.title, 'il titolo', 'Dai un nome all’argomento.')]);
  const helper = helperLine(summary);
  const preview = topicPreview({ title: draft.title, examName });

  const submit = () => {
    if (!gate.check(summary)) return;
    return gate.save(async () => {
      await addTopic({ examId, title: draft.title.trim() });
      setSaved(preview);
    });
  };

  return (
    <AddSheet
      eyebrow={ADD.topic.eyebrow}
      title={ADD.topic.title}
      intro={ADD.topic.intro}
      badge={<AddRing value={summary.ring} icon="topic" complete={summary.valid} />}
      onCancel={cancel}
      footer={{
        helper: helper.text,
        helperGood: helper.good,
        error: gate.error?.field === 'save' ? gate.error.message : null,
        label: ADD.topic.cta,
        active: summary.valid,
        onPress: submit,
      }}
      done={
        saved ? (
          <DoneScreen
            title={ADD.topic.doneTitle}
            description={ADD.topic.doneSub}
            preview={saved}
            onDone={() => router.back()}
            secondaryLabel={ADD.topic.again}
            onSecondary={() => {
              // Same exam, empty title: the usual reason to add a second one.
              setDraft({ title: '', examId });
              gate.clear();
              gate.reopen();
              setSaved(null);
              setRound((value) => value + 1);
            }}
          />
        ) : null
      }>
      <PreviewSlot model={preview} />
      <TopicFields
        key={round}
        draft={{ ...draft, examId }}
        exams={exams}
        onChange={setDraft}
        error={gate.error}
        onNameTyped={gate.clearName}
        shakeStyle={gate.shakeStyle}
      />
    </AddSheet>
  );
}
