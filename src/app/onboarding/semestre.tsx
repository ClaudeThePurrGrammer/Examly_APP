import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { DateField } from '@/components/ui/date-field';
import { Surface } from '@/components/ui/surface';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { ExamForm, type ExamFormHandle } from '@/features/exams/exam-form';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
import { StepLayout } from '@/features/onboarding/step-layout';
import { useTheme } from '@/hooks/use-theme';
import type { ISODate } from '@/types';
import { toDisplayDate } from '@/utils/date';

/** Which field an error belongs to, so the message and the red ring land on it. */
type FieldError = { field: 'title' | 'date'; message: string } | null;

export default function SemesterStep() {
  const theme = useTheme();
  const { setup, setProfileField, addCourse, removeCourse, addExam, removeExam, addDeadline, removeDeadline } =
    useOnboarding();

  return (
    <StepLayout
      step={2}
      title="Aggiungi il tuo semestre"
      subtitle="Corsi, esami e scadenze. Puoi saltare e farlo dopo: partiremo da un semestre di esempio."
      footer={
        <>
          <Button label="Continua" onPress={() => router.push('/onboarding/studio')} />
          <Button
            label="Salta per ora"
            variant="secondary"
            onPress={() => router.push('/onboarding/studio')}
          />
        </>
      }>
      <View style={{ gap: theme.spacing.lg }}>
        <TextField
          label="Come ti chiami"
          placeholder="Il tuo nome"
          value={setup.profile.name}
          onChangeText={(value) => setProfileField('name', value)}
          autoCapitalize="words"
        />
        <TextField
          label="Università"
          placeholder="Es. Università di Bologna"
          value={setup.profile.university}
          onChangeText={(value) => setProfileField('university', value)}
        />
        <TextField
          label="Corso di studi"
          placeholder="Es. Ingegneria Informatica"
          value={setup.profile.degree}
          onChangeText={(value) => setProfileField('degree', value)}
        />
      </View>

      <CourseEditor courses={setup.courses} onAdd={addCourse} onRemove={removeCourse} />

      <ExamEditor
        courses={setup.courses}
        exams={setup.exams}
        onAdd={addExam}
        onRemove={removeExam}
      />

      <DeadlineEditor
        deadlines={setup.deadlines}
        onAdd={addDeadline}
        onRemove={removeDeadline}
      />
    </StepLayout>
  );
}

type Editor = ReturnType<typeof useOnboarding>;

function CourseEditor({
  courses,
  onAdd,
  onRemove,
}: {
  courses: Editor['setup']['courses'];
  onAdd: Editor['addCourse'];
  onRemove: Editor['removeCourse'];
}) {
  const theme = useTheme();
  const [name, setName] = useState('');

  const submit = () => {
    if (!name.trim()) return;
    onAdd(name);
    setName('');
  };

  return (
    <EditorSection title="Corsi" count={courses.length}>
      <TextField
        label="Nome del corso"
        placeholder="Es. Programmazione II"
        value={name}
        onChangeText={setName}
        onSubmitEditing={submit}
        returnKeyType="done"
      />
      <Button label="Aggiungi corso" variant="secondary" icon="plus" onPress={submit} />

      {courses.map((course) => (
        <Row key={course.id} title={course.name} onRemove={() => onRemove(course.id)} />
      ))}

      {courses.length === 0 ? (
        <Text variant="caption" tone="subtle">
          Nessun corso ancora. Aggiungine almeno uno per pianificare sui tuoi dati.
        </Text>
      ) : null}

      <View style={{ height: theme.spacing.xs }} />
    </EditorSection>
  );
}

function ExamEditor({
  courses,
  exams,
  onAdd,
  onRemove,
}: {
  courses: Editor['setup']['courses'];
  exams: Editor['setup']['exams'];
  onAdd: Editor['addExam'];
  onRemove: Editor['removeExam'];
}) {
  const formRef = useRef<ExamFormHandle>(null);

  return (
    <EditorSection title="Esami" count={exams.length}>
      <ExamForm ref={formRef} courses={courses} onSubmit={onAdd} />
      <Button
        label="Aggiungi esame"
        variant="secondary"
        icon="plus"
        disabled={courses.length === 0}
        onPress={() => formRef.current?.submit()}
      />

      {exams.map((exam) => (
        <Row
          key={exam.id}
          title={exam.name}
          subtitle={toDisplayDate(exam.date)}
          onRemove={() => onRemove(exam.id)}
        />
      ))}
    </EditorSection>
  );
}

function DeadlineEditor({
  deadlines,
  onAdd,
  onRemove,
}: {
  deadlines: Editor['setup']['deadlines'];
  onAdd: Editor['addDeadline'];
  onRemove: Editor['removeDeadline'];
}) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState<ISODate | null>(null);
  const [error, setError] = useState<FieldError>(null);

  const submit = () => {
    if (!title.trim()) {
      setError({ field: 'title', message: 'Dai un nome alla scadenza.' });
      return;
    }
    if (!date) {
      setError({ field: 'date', message: 'Scegli la data della scadenza.' });
      return;
    }

    onAdd({ title: title.trim(), date });
    setTitle('');
    setDate(null);
    setError(null);
  };

  return (
    <EditorSection title="Scadenze" count={deadlines.length}>
      <TextField
        label="Titolo"
        placeholder="Es. Consegna progetto di Reti"
        value={title}
        onChangeText={(text) => {
          setTitle(text);
          if (error?.field === 'title') setError(null);
        }}
        error={error?.field === 'title' ? error.message : null}
      />
      <DateField
        label="Data"
        value={date}
        onChange={(picked) => {
          setDate(picked);
          setError(null);
        }}
        accessibilityLabel="Scegli la data della scadenza"
        error={error?.field === 'date' ? error.message : null}
      />
      <Button label="Aggiungi scadenza" variant="secondary" icon="plus" onPress={submit} />

      {deadlines.map((deadline) => (
        <Row
          key={deadline.id}
          title={deadline.title}
          subtitle={toDisplayDate(deadline.date)}
          onRemove={() => onRemove(deadline.id)}
        />
      ))}
    </EditorSection>
  );
}

function EditorSection({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  const theme = useTheme();

  return (
    <View style={{ gap: theme.spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
        <Text variant="label" tone="muted" style={{ flex: 1, textTransform: 'uppercase' }}>
          {title}
        </Text>
        {count > 0 ? (
          <Text variant="label" tone="accent">
            {count}
          </Text>
        ) : null}
      </View>
      <Surface style={{ gap: theme.spacing.md }}>{children}</Surface>
    </View>
  );
}

function Row({
  title,
  subtitle,
  onRemove,
}: {
  title: string;
  subtitle?: string;
  onRemove: () => void;
}) {
  const theme = useTheme();

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.md,
        paddingTop: theme.spacing.md,
        borderTopWidth: theme.borderWidth.hairline,
        borderTopColor: theme.colors.border,
      }}>
      <View style={{ flex: 1 }}>
        <Text variant="bodyMedium">{title}</Text>
        {subtitle ? (
          <Text variant="caption" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Rimuovi ${title}`}
        hitSlop={14}
        onPress={onRemove}>
        <Icon name="close" size={18} color={theme.colors.textSubtle} />
      </Pressable>
    </View>
  );
}
