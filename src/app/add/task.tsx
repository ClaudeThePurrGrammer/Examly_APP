import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { ADD } from '@/constants/copy';
import {
  dateRequirement,
  datedPreview,
  helperLine,
  nameRequirement,
  summarize,
  textParam,
  validIsoDate,
} from '@/features/add/add-logic';
import { AddRing, PreviewSlot } from '@/features/add/add-parts';
import { AddSheet, DoneScreen } from '@/features/add/add-sheet';
import { useAddGate } from '@/features/add/use-add-gate';
import { TaskFields } from '@/features/calendar/task-form';
import { addTask } from '@/services/tasks.service';
import type { ISODate } from '@/types';

/** Also reachable pre-filled from an Aurey `create_reminder` action card's "Modifica". */
export default function AddTaskScreen() {
  const params = useLocalSearchParams<{ title?: string; date?: ISODate }>();
  const [title, setTitle] = useState(textParam(params.title));
  const [date, setDate] = useState<ISODate | null>(validIsoDate(params.date));
  const [saved, setSaved] = useState(false);
  const gate = useAddGate();

  const summary = summarize([
    nameRequirement(title, 'cosa fare', 'Dai un nome al promemoria.'),
    dateRequirement(date, 'Scegli la data del promemoria.'),
  ]);
  const helper = helperLine(summary);
  const preview = datedPreview({ title, date, placeholder: 'Cosa devi fare', label: 'Promemoria' });

  const submit = () => {
    if (!gate.check(summary) || date === null) return;
    return gate.save(async () => {
      await addTask({ title: title.trim(), date });
      setSaved(true);
    });
  };

  return (
    <AddSheet
      eyebrow={ADD.task.eyebrow}
      title={ADD.task.title}
      intro={ADD.task.intro}
      badge={<AddRing value={summary.ring} icon="reminder" complete={summary.valid} />}
      onCancel={() => router.back()}
      footer={{
        helper: helper.text,
        helperGood: helper.good,
        error: gate.error?.field === 'save' ? gate.error.message : null,
        label: ADD.task.cta,
        active: summary.valid,
        onPress: submit,
      }}
      done={
        saved ? (
          <DoneScreen
            title={ADD.task.doneTitle}
            description={ADD.task.doneSub}
            preview={preview}
            onDone={() => router.back()}
            secondaryLabel={ADD.task.next}
            onSecondary={() => router.replace('/agenda')}
          />
        ) : null
      }>
      <PreviewSlot model={preview} />
      <TaskFields
        title={title}
        date={date}
        error={gate.error}
        shakeStyle={gate.shakeStyle}
        onTitle={(text) => {
          setTitle(text);
          gate.clearName();
        }}
        onDate={(picked) => {
          setDate(picked);
          gate.clear();
        }}
      />
    </AddSheet>
  );
}
