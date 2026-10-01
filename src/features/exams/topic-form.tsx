import { forwardRef, useImperativeHandle, useState } from 'react';
import { View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { useTheme } from '@/hooks/use-theme';
import type { Exam } from '@/types';

export type TopicFormSubmit = { examId: string; title: string };

export type TopicFormHandle = { submit: () => void };

export type TopicFormProps = {
  exams: Exam[];
  initial?: Partial<TopicFormSubmit>;
  onSubmit: (input: TopicFormSubmit) => void;
};

/** Title + exam for one student-added argomento. Backs "Aggiungi argomento" and Aurey's `add_topic` action. */
export const TopicForm = forwardRef<TopicFormHandle, TopicFormProps>(function TopicForm(
  { exams, initial, onSubmit },
  ref,
) {
  const theme = useTheme();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [examId, setExamId] = useState<string | null>(initial?.examId ?? exams[0]?.id ?? null);
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (!title.trim()) {
      setError('Dai un nome all’argomento.');
      return;
    }
    if (!examId) {
      setError('Scegli a quale esame collegarlo.');
      return;
    }

    onSubmit({ title: title.trim(), examId });
    setError(null);
  };

  useImperativeHandle(ref, () => ({ submit }));

  if (exams.length === 0) {
    return (
      <Text variant="body" tone="muted">
        Aggiungi prima un esame per poter registrare un argomento.
      </Text>
    );
  }

  return (
    <View style={{ gap: theme.spacing.md }}>
      <TextField
        label="Nome dell'argomento"
        placeholder="Es. Ereditarietà"
        value={title}
        onChangeText={setTitle}
        error={error}
      />

      <View style={{ gap: theme.spacing.sm }}>
        <Text variant="label" tone="muted">
          ESAME
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
          {exams.map((exam) => (
            <Chip
              key={exam.id}
              label={exam.name}
              selected={examId === exam.id}
              onPress={() => setExamId(exam.id)}
            />
          ))}
        </View>
      </View>
    </View>
  );
});
