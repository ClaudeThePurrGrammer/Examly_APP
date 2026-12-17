import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { DateField } from '@/components/ui/date-field';
import { Text } from '@/components/ui/text';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
import {
  CountedTitle,
  EditorRow,
  ErrorLine,
  FloatingField,
  OutlineAddButton,
  Panel,
  PillChip,
  SectionLabel,
  formatShortDate,
  useShake,
} from '@/features/onboarding/onboarding-ui';
import { StepLayout } from '@/features/onboarding/step-layout';
import { useTheme } from '@/hooks/use-theme';
import type { ISODate } from '@/types';

/** Which field an error belongs to, so the message and the warm ring land on it. */
type FieldError = { field: 'name' | 'date'; message: string } | null;

/** Midnight today: an exam can be today, never in the past. */
function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export default function SemesterStep() {
  const {
    setup,
    setProfileField,
    addCourse,
    removeCourse,
    addExam,
    removeExam,
    addDeadline,
    removeDeadline,
  } = useOnboarding();

  const goNext = () => router.push('/onboarding/studio');

  return (
    <StepLayout
      step={3}
      title="Aggiungi il tuo semestre"
      subtitle="Corsi, esami e scadenze. Puoi saltare e farlo dopo: partiremo da un semestre di esempio."
      onSkip={goNext}
      footer={
        <>
          <Button size="large" label="Continua" onPress={goNext} />
          <Button variant="text" label="Salta per ora" onPress={goNext} />
        </>
      }>
      <View style={{ gap: 10 }}>
        <FloatingField
          label="Come ti chiami"
          placeholder="Il tuo nome"
          value={setup.profile.name}
          onChangeText={(value) => setProfileField('name', value)}
          autoCapitalize="words"
          autoComplete="off"
        />
        <FloatingField
          label="Università"
          placeholder="Es. Università di Bologna"
          value={setup.profile.university}
          onChangeText={(value) => setProfileField('university', value)}
          autoComplete="off"
        />
        <FloatingField
          label="Corso di studi"
          placeholder="Es. Ingegneria Informatica"
          value={setup.profile.degree}
          onChangeText={(value) => setProfileField('degree', value)}
          autoComplete="off"
        />
      </View>

      <CourseEditor courses={setup.courses} exams={setup.exams} onAdd={addCourse} onRemove={removeCourse} />
      <ExamEditor courses={setup.courses} exams={setup.exams} onAdd={addExam} onRemove={removeExam} />
      <DeadlineEditor deadlines={setup.deadlines} onAdd={addDeadline} onRemove={removeDeadline} />
    </StepLayout>
  );
}

type Editor = ReturnType<typeof useOnboarding>;

function CourseEditor({
  courses,
  exams,
  onAdd,
  onRemove,
}: {
  courses: Editor['setup']['courses'];
  exams: Editor['setup']['exams'];
  onAdd: Editor['addCourse'];
  onRemove: Editor['removeCourse'];
}) {
  const theme = useTheme();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const shake = useShake();

  const submit = () => {
    if (!name.trim()) {
      setError('Dai un nome al corso.');
      shake.run();
      return;
    }
    onAdd(name);
    setName('');
    setError(null);
  };

  return (
    <View style={{ gap: theme.spacing.md }}>
      <CountedTitle title="Corsi" count={courses.length} />
      <Panel>
        <FloatingField
          label="Nome del corso"
          placeholder="Es. Programmazione II"
          value={name}
          onChangeText={(value) => {
            setName(value);
            setError(null);
          }}
          onSubmitEditing={submit}
          returnKeyType="done"
          hasError={Boolean(error)}
          shakeStyle={shake.style}
          autoComplete="off"
        />
        {error ? <ErrorLine tight message={error} /> : null}
        <OutlineAddButton label="Aggiungi corso" onPress={submit} />

        {courses.map((course) => (
          <EditorRow
            key={course.id}
            title={course.name}
            onRemove={() => {
              const linked = exams.filter((exam) => exam.courseId === course.id).length;
              if (linked > 0) {
                // Never delete exams as a side effect of deleting their course.
                setError(
                  linked === 1
                    ? `“${course.name}” ha un esame collegato: eliminalo prima di eliminare il corso.`
                    : `“${course.name}” ha ${linked} esami collegati: eliminali prima di eliminare il corso.`,
                );
                shake.run();
                return;
              }
              setError(null);
              onRemove(course.id);
            }}
          />
        ))}

        {courses.length === 0 ? (
          <Text style={{ ...theme.typeV2.footnote, color: theme.colors.textSubtle }}>
            Nessun corso ancora. Aggiungine almeno uno per pianificare sui tuoi dati.
          </Text>
        ) : null}
      </Panel>
    </View>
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
  const theme = useTheme();
  const [courseId, setCourseId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [date, setDate] = useState<ISODate | null>(null);
  const [error, setError] = useState<FieldError>(null);
  const shake = useShake();

  // Falls back to the first course, so removing the selected one never leaves a dangling id.
  const selected = courses.find((course) => course.id === courseId) ?? courses[0] ?? null;

  const submit = () => {
    if (!selected) return;
    if (!name.trim()) {
      setError({ field: 'name', message: 'Dai un nome all’esame.' });
      shake.run();
      return;
    }
    if (!date) {
      setError({ field: 'date', message: 'Scegli la data dell’esame.' });
      return;
    }
    onAdd({ name: name.trim(), date, courseId: selected.id });
    setName('');
    setDate(null);
    setError(null);
  };

  return (
    <View style={{ gap: theme.spacing.md }}>
      <CountedTitle title="Esami" count={exams.length} />
      <Panel>
        {courses.length > 0 ? (
          <View style={{ gap: 10 }}>
            <SectionLabel>Corso</SectionLabel>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              // Bleeds to the card's edge so chips scroll under the border, as on the board.
              style={{ marginHorizontal: -theme.spacing.lg }}
              contentContainerStyle={{
                gap: theme.spacing.sm,
                paddingHorizontal: theme.spacing.lg,
                // The board's scroller pads 2 above and 4 below, so the pills' lift isn't clipped.
                paddingTop: 2,
                paddingBottom: 4,
              }}>
              {courses.map((course) => (
                <PillChip
                  key={course.id}
                  compact
                  label={course.name}
                  selected={course.id === selected?.id}
                  onPress={() => setCourseId(course.id)}
                />
              ))}
            </ScrollView>
          </View>
        ) : (
          <Text style={{ ...theme.typeV2.footnote, color: theme.colors.textSubtle }}>
            Aggiungi prima un corso per collegarci gli esami.
          </Text>
        )}

        <FloatingField
          label="Nome dell’esame"
          placeholder="Es. Analisi II"
          value={name}
          onChangeText={(value) => {
            setName(value);
            setError(null);
          }}
          hasError={error?.field === 'name'}
          shakeStyle={shake.style}
          autoComplete="off"
        />
        {error?.field === 'name' ? <ErrorLine tight message={error.message} /> : null}

        <View style={{ gap: 10 }}>
          <DateField
            label="Data"
            value={date}
            onChange={(picked) => {
              setDate(picked);
              setError(null);
            }}
            minimumDate={startOfToday()}
            accessibilityLabel="Scegli la data dell’esame"
          />
          {error?.field === 'date' ? <ErrorLine message={error.message} /> : null}
        </View>

        <OutlineAddButton label="Aggiungi esame" dimmed={courses.length === 0} onPress={submit} />

        {exams.map((exam) => {
          const course = courses.find((item) => item.id === exam.courseId);
          return (
            <EditorRow
              key={exam.id}
              title={exam.name}
              subtitle={
                course ? `${formatShortDate(exam.date)} · ${course.name}` : formatShortDate(exam.date)
              }
              onRemove={() => onRemove(exam.id)}
            />
          );
        })}
      </Panel>
    </View>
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
  const theme = useTheme();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState<ISODate | null>(null);
  const [error, setError] = useState<FieldError>(null);
  const shake = useShake();

  const submit = () => {
    if (!title.trim()) {
      setError({ field: 'name', message: 'Dai un nome alla scadenza.' });
      shake.run();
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
    <View style={{ gap: theme.spacing.md }}>
      <CountedTitle title="Scadenze" count={deadlines.length} />
      <Panel>
        <FloatingField
          label="Titolo"
          placeholder="Es. Consegna progetto di Reti"
          value={title}
          onChangeText={(value) => {
            setTitle(value);
            setError(null);
          }}
          hasError={error?.field === 'name'}
          shakeStyle={shake.style}
          autoComplete="off"
        />
        {error?.field === 'name' ? <ErrorLine tight message={error.message} /> : null}

        <View style={{ gap: 10 }}>
          <DateField
            label="Data"
            value={date}
            onChange={(picked) => {
              setDate(picked);
              setError(null);
            }}
            accessibilityLabel="Scegli la data della scadenza"
          />
          {error?.field === 'date' ? <ErrorLine message={error.message} /> : null}
        </View>

        <OutlineAddButton label="Aggiungi scadenza" onPress={submit} />

        {deadlines.map((deadline) => (
          <EditorRow
            key={deadline.id}
            title={deadline.title}
            subtitle={formatShortDate(deadline.date)}
            onRemove={() => onRemove(deadline.id)}
          />
        ))}
      </Panel>
    </View>
  );
}
