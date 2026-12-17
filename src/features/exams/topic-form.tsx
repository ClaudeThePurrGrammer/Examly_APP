import { View } from 'react-native';

import { ADD } from '@/constants/copy';
import { ChoiceChips, NameField, Section, TuckedError } from '@/features/add/add-parts';
import type { GateError } from '@/features/add/use-add-gate';
import type { FloatingFieldProps } from '@/features/onboarding/onboarding-ui';
import { useTheme } from '@/hooks/use-theme';
import type { Exam } from '@/types';

export type TopicDraft = { title: string; examId: string | null };

export type TopicFieldsProps = {
  draft: TopicDraft;
  exams: Exam[];
  onChange: (next: TopicDraft) => void;
  error: GateError;
  onNameTyped: () => void;
  shakeStyle: FloatingFieldProps['shakeStyle'];
};

/** Title and exam of one student-added argomento, as controlled fields (see `ExamFields`). */
export function TopicFields({ draft, exams, onChange, error, onNameTyped, shakeStyle }: TopicFieldsProps) {
  const theme = useTheme();
  const selectedExam = draft.examId ?? exams[0]?.id ?? null;

  return (
    <Section>
      <View style={{ gap: theme.spacing.gutter }}>
        <NameField
          label={ADD.topic.nameLabel}
          placeholder={ADD.topic.namePlaceholder}
          value={draft.title}
          hasValue={draft.title.trim().length > 0}
          hasError={error?.field === 'name'}
          shakeStyle={shakeStyle}
          onChangeText={(title) => {
            onChange({ ...draft, title });
            onNameTyped();
          }}
        />
        {error?.field === 'name' ? <TuckedError message={error.message} /> : null}
      </View>
      <ChoiceChips
        label={ADD.topic.examLabel}
        options={exams.map((exam) => ({ value: exam.id, label: exam.name }))}
        value={selectedExam}
        onChange={(examId) => onChange({ ...draft, examId })}
      />
    </Section>
  );
}
