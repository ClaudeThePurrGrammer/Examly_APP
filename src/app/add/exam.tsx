import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler } from 'react-native';

import { LoadingState } from '@/components/ui/loading-state';
import { ADD } from '@/constants/copy';
import {
  dateRequirement,
  examPreview,
  helperLine,
  knownId,
  textParam,
  validIsoDate,
  nameRequirement,
  summarize,
  type PreviewModel,
} from '@/features/add/add-logic';
import { AddDisc, AddRing, PreviewSlot } from '@/features/add/add-parts';
import { AddSheet, ChainScene, DoneScreen } from '@/features/add/add-sheet';
import { useAddGate } from '@/features/add/use-add-gate';
import { ExamFields, type ExamDraft } from '@/features/exams/exam-form';
import { addExam, getCourses } from '@/services/semester.service';
import type { Course, ISODate } from '@/types';

/** The step every new exam goes through: its programme. Required, so the page it opens cannot be left early. */
const openProgram = (examId: string) =>
  router.replace({ pathname: '/program', params: { examId, required: '1' } });

/** Also reachable pre-filled from an Aurey `add_exam` action card's "Modifica" — `courseId` there is already resolved to a real course. */
export default function AddExamScreen() {
  const params = useLocalSearchParams<{ name?: string; date?: ISODate; courseId?: string }>();
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [draft, setDraft] = useState<ExamDraft>({
    name: textParam(params.name),
    // Pre-fill comes from a URL: a malformed date or an unknown course is dropped, not trusted.
    date: validIsoDate(params.date),
    courseId: params.courseId ?? null,
  });
  const [saved, setSaved] = useState<{ id: string; preview: PreviewModel } | null>(null);
  const gate = useAddGate();

  useFocusEffect(
    useCallback(() => {
      getCourses().then(setCourses);
    }, []),
  );

  // Saved: the sheet cannot be swiped or backed out of, the next thing is the programme. `[Inference]` that
  // the native sheet honours `gestureEnabled`; if it does not, the exam page and the Esami tab still ask for it.
  const savedId = saved?.id ?? null;
  useFocusEffect(
    useCallback(() => {
      if (!savedId) return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        openProgram(savedId);
        return true;
      });
      return () => subscription.remove();
    }, [savedId]),
  );

  const cancel = () => router.back();

  if (courses === null) {
    return (
      <AddSheet eyebrow={ADD.exam.eyebrow} title={ADD.exam.title} intro={ADD.exam.intro} onCancel={cancel}>
        <LoadingState label="Carico i tuoi corsi…" fill={false} />
      </AddSheet>
    );
  }

  // Esame needs a course to hang from: with none, the sheet says where to start.
  if (courses.length === 0) {
    return (
      <AddSheet
        eyebrow={ADD.exam.eyebrow}
        title={ADD.exam.title}
        intro={ADD.exam.intro}
        badge={<AddDisc icon="exam" />}
        onCancel={cancel}
        footer={{ label: ADD.noCourses.cta, active: true, onPress: () => router.replace('/add/course') }}>
        <ChainScene
          activeIndex={0}
          heading={ADD.noCourses.title}
          text={ADD.noCourses.description}
          nodes={[
            { icon: 'course', ...ADD.chain.course },
            { icon: 'exam', ...ADD.chain.exam },
            { icon: 'topic', ...ADD.chain.topic },
          ]}
        />
      </AddSheet>
    );
  }

  const courseId =
    knownId(
      draft.courseId,
      courses.map((course) => course.id),
    ) ?? courses[0].id;
  const courseName = courses.find((course) => course.id === courseId)?.name ?? null;
  const summary = summarize([
    nameRequirement(draft.name, 'il nome', 'Dai un nome all’esame.'),
    dateRequirement(draft.date, 'Scegli la data dell’esame.'),
  ]);
  const helper = helperLine(summary);
  const preview = examPreview({ name: draft.name, date: draft.date, courseName });

  const submit = () => {
    const date = draft.date;
    if (!gate.check(summary) || date === null) return;
    return gate.save(async () => {
      const exam = await addExam({ name: draft.name.trim(), date, courseId });
      setSaved({ id: exam.id, preview });
    });
  };

  return (
    <>
      <Stack.Screen options={{ gestureEnabled: saved === null }} />
      <AddSheet
        eyebrow={ADD.exam.eyebrow}
        title={ADD.exam.title}
        intro={ADD.exam.intro}
        badge={<AddRing value={summary.ring} icon="exam" complete={summary.valid} />}
        onCancel={cancel}
        footer={{
          helper: helper.text,
          helperGood: helper.good,
          error: gate.error?.field === 'save' ? gate.error.message : null,
          label: ADD.exam.cta,
          active: summary.valid,
          onPress: submit,
        }}
        done={
          saved ? (
            <DoneScreen
              title={ADD.exam.doneTitle}
              description={ADD.exam.doneSub}
              preview={saved.preview}
              // The exam is only half made without its programme, so this is the way on, not "Fatto": no skip here.
              primaryLabel={ADD.exam.upload}
              onDone={() => openProgram(saved.id)}
            />
          ) : null
        }>
        <PreviewSlot model={preview} />
        <ExamFields
          draft={{ ...draft, courseId }}
          courses={courses}
          onChange={setDraft}
          error={gate.error}
          onNameTyped={gate.clearName}
          onPicked={gate.clear}
          shakeStyle={gate.shakeStyle}
        />
      </AddSheet>
    </>
  );
}
