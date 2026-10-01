import { forwardRef, useImperativeHandle, useState } from 'react';
import { View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { useTheme } from '@/hooks/use-theme';
import type { Course, Weekday } from '@/types';
import { WEEKDAY_LABELS, WEEK_MONDAY_FIRST, isValidTime } from '@/utils/date';

export type LessonFormSubmit = {
  courseId: string;
  weekday: Weekday;
  startTime: string;
  endTime: string;
  location?: string;
};

export type LessonFormHandle = { submit: () => void };

export type LessonFormProps = {
  courses: Course[];
  initial?: LessonFormSubmit;
  onSubmit: (input: LessonFormSubmit) => void;
};

/** Course, weekday and time range for a recurring lecture. */
export const LessonForm = forwardRef<LessonFormHandle, LessonFormProps>(function LessonForm(
  { courses, initial, onSubmit },
  ref,
) {
  const theme = useTheme();
  const [courseId, setCourseId] = useState<string | null>(initial?.courseId ?? courses[0]?.id ?? null);
  const [weekday, setWeekday] = useState<Weekday>(initial?.weekday ?? 1);
  const [startTime, setStartTime] = useState(initial?.startTime ?? '');
  const [endTime, setEndTime] = useState(initial?.endTime ?? '');
  const [location, setLocation] = useState(initial?.location ?? '');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (!courseId) {
      setError('Aggiungi prima un corso a cui collegare la lezione.');
      return;
    }
    if (!isValidTime(startTime) || !isValidTime(endTime)) {
      setError('Orario non valido. Usa il formato HH:MM, es. 09:00.');
      return;
    }
    if (endTime <= startTime) {
      setError("L'orario di fine deve essere dopo quello di inizio.");
      return;
    }

    onSubmit({
      courseId,
      weekday,
      startTime: startTime.trim(),
      endTime: endTime.trim(),
      location: location.trim() || undefined,
    });
    if (!initial) {
      setStartTime('');
      setEndTime('');
      setLocation('');
    }
    setError(null);
  };

  useImperativeHandle(ref, () => ({ submit }));

  if (courses.length === 0) {
    return (
      <Text variant="body" tone="muted">
        Aggiungi prima un corso per poter registrare una lezione.
      </Text>
    );
  }

  return (
    <View style={{ gap: theme.spacing.md }}>
      <View style={{ gap: theme.spacing.sm }}>
        <Text variant="label" tone="muted">
          CORSO
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
          {courses.map((course) => (
            <Chip
              key={course.id}
              label={course.name}
              selected={courseId === course.id}
              onPress={() => setCourseId(course.id)}
            />
          ))}
        </View>
      </View>

      <View style={{ gap: theme.spacing.sm }}>
        <Text variant="label" tone="muted">
          GIORNO
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
          {WEEK_MONDAY_FIRST.map((day) => (
            <Chip
              key={day}
              label={WEEKDAY_LABELS[day]}
              selected={weekday === day}
              onPress={() => setWeekday(day)}
            />
          ))}
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
        <View style={{ flex: 1 }}>
          <TextField
            label="Inizio"
            placeholder="09:00"
            value={startTime}
            onChangeText={setStartTime}
            keyboardType="number-pad"
            maxLength={5}
          />
        </View>
        <View style={{ flex: 1 }}>
          <TextField
            label="Fine"
            placeholder="11:00"
            value={endTime}
            onChangeText={setEndTime}
            keyboardType="number-pad"
            maxLength={5}
          />
        </View>
      </View>

      <TextField
        label="Aula (facoltativo)"
        placeholder="Es. Aula A1"
        value={location}
        onChangeText={setLocation}
      />

      {error ? (
        <Text variant="caption" style={{ color: theme.colors.danger }}>
          {error}
        </Text>
      ) : null}
    </View>
  );
});
