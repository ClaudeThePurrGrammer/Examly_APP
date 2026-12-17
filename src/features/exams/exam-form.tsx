import { View } from 'react-native';

import { ADD } from '@/constants/copy';
import { ChoiceChips, DateBlock, NameField, Section, TuckedError } from '@/features/add/add-parts';
import type { GateError } from '@/features/add/use-add-gate';
import type { FloatingFieldProps } from '@/features/onboarding/onboarding-ui';
import { useTheme } from '@/hooks/use-theme';
import type { Course, ISODate } from '@/types';

export type ExamDraft = { name: string; date: ISODate | null; courseId: string | null };

export type ExamFieldsProps = {
  draft: ExamDraft;
  courses: Course[];
  onChange: (next: ExamDraft) => void;
  error: GateError;
  onNameTyped: () => void;
  onPicked: () => void;
  shakeStyle: FloatingFieldProps['shakeStyle'];
};

/**
 * Name, date and course of an exam, as controlled fields. The sheet owns the
 * draft so its ring, preview and helper line can read it; this component
 * draws it. (It used to keep its own state and expose `submit()` through a
 * ref, which left the sheet unable to see what was filled in.)
 */
export function ExamFields({
  draft,
  courses,
  onChange,
  error,
  onNameTyped,
  onPicked,
  shakeStyle,
}: ExamFieldsProps) {
  const theme = useTheme();
  const selectedCourse = draft.courseId ?? courses[0]?.id ?? null;

  return (
    <Section>
      <View style={{ gap: theme.spacing.gutter }}>
        <NameField
          label={ADD.exam.nameLabel}
          placeholder={ADD.exam.namePlaceholder}
          value={draft.name}
          hasValue={draft.name.trim().length > 0}
          hasError={error?.field === 'name'}
          shakeStyle={shakeStyle}
          onChangeText={(name) => {
            onChange({ ...draft, name });
            onNameTyped();
          }}
        />
        {error?.field === 'name' ? <TuckedError message={error.message} /> : null}
      </View>
      <DateBlock
        value={draft.date}
        error={error?.field === 'date' ? error.message : null}
        accessibilityLabel="Scegli la data dell’esame"
        onChange={(date) => {
          onChange({ ...draft, date });
          onPicked();
        }}
      />
      <ChoiceChips
        label={ADD.exam.courseLabel}
        options={courses.map((course) => ({ value: course.id, label: course.name }))}
        value={selectedCourse}
        onChange={(courseId) => onChange({ ...draft, courseId })}
      />
    </Section>
  );
}
