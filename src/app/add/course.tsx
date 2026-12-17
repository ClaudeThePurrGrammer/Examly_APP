import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ADD } from '@/constants/copy';
import { coursePreview, helperLine, nameRequirement, summarize } from '@/features/add/add-logic';
import { AddRing, NameField, PreviewSlot, Section, TuckedError } from '@/features/add/add-parts';
import { AddSheet, DoneScreen } from '@/features/add/add-sheet';
import { useAddGate } from '@/features/add/use-add-gate';
import { useTheme } from '@/hooks/use-theme';
import { addCourse } from '@/services/semester.service';

export default function AddCourseScreen() {
  const theme = useTheme();
  const [name, setName] = useState('');
  const [savedName, setSavedName] = useState<string | null>(null);
  const gate = useAddGate();

  const summary = summarize([nameRequirement(name, 'il titolo', 'Dai un nome al corso.')]);
  const helper = helperLine(summary);

  const submit = () => {
    if (!gate.check(summary)) return;
    return gate.save(async () => {
      await addCourse(name);
      setSavedName(name.trim());
    });
  };

  return (
    <AddSheet
      eyebrow={ADD.course.eyebrow}
      title={ADD.course.title}
      intro={ADD.course.intro}
      badge={<AddRing value={summary.ring} icon="course" complete={summary.valid} />}
      onCancel={() => router.back()}
      footer={{
        helper: helper.text,
        helperGood: helper.good,
        error: gate.error?.field === 'save' ? gate.error.message : null,
        label: ADD.course.cta,
        active: summary.valid,
        onPress: submit,
      }}
      done={
        savedName !== null ? (
          <DoneScreen
            title={ADD.course.doneTitle}
            description={ADD.course.doneSub}
            preview={coursePreview({ name: savedName })}
            onDone={() => router.back()}
            secondaryLabel={ADD.course.next}
            onSecondary={() => router.replace('/add/exam')}
          />
        ) : null
      }>
      <PreviewSlot model={coursePreview({ name })} />
      <Section>
        <View style={{ gap: theme.spacing.gutter }}>
          <NameField
            label={ADD.course.nameLabel}
            placeholder={ADD.course.namePlaceholder}
            value={name}
            hasValue={name.trim().length > 0}
            hasError={gate.error?.field === 'name'}
            shakeStyle={gate.shakeStyle}
            onChangeText={(text) => {
              setName(text);
              gate.clearName();
            }}
            onSubmitEditing={submit}
          />
          {gate.error?.field === 'name' ? <TuckedError message={gate.error.message} /> : null}
        </View>
      </Section>
    </AddSheet>
  );
}
