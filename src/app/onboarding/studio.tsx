import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { DateField } from '@/components/ui/date-field';
import { Text } from '@/components/ui/text';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
import { StepLayout } from '@/features/onboarding/step-layout';
import { useTheme } from '@/hooks/use-theme';
import type { ISODate, StudyPriority, Weekday } from '@/types';
import { WEEKDAY_LABELS, formatDuration } from '@/utils/date';

const DAILY_OPTIONS = [60, 90, 120, 180, 240];

/** Monday first: how Italian students read a week. */
const WEEK: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

const PRIORITIES: { value: StudyPriority; label: string; hint: string }[] = [
  { value: 'superare-tutti', label: 'Superare tutti gli esami', hint: 'Copertura prima della profondità.' },
  { value: 'voti-alti', label: 'Puntare a voti alti', hint: 'Più tempo sugli esami che contano di più.' },
  { value: 'recupero', label: 'Recuperare arretrati', hint: 'Prima gli esami rimasti indietro.' },
  { value: 'equilibrio', label: 'Equilibrio', hint: 'Carico costante, senza picchi.' },
];

export default function StudyHabitsStep() {
  const theme = useTheme();
  const { preferences, setPreferences } = useOnboarding();

  const [targetDate, setTargetDate] = useState<ISODate | null>(preferences.targetDate ?? null);

  const toggleDay = (day: Weekday) => {
    const days = preferences.preferredDays.includes(day)
      ? preferences.preferredDays.filter((d) => d !== day)
      : [...preferences.preferredDays, day];
    setPreferences({ preferredDays: days });
  };

  const next = () => {
    // The target date is optional and now comes from a picker, so there is no
    // longer an invalid value to reject — only "chosen" or "left empty".
    setPreferences({ targetDate });

    if (preferences.preferredDays.length === 0) {
      // Nothing to plan on: fall back to weekdays instead of blocking.
      setPreferences({ preferredDays: [1, 2, 3, 4, 5] });
    }

    router.push('/onboarding/pronto');
  };

  return (
    <StepLayout
      step={3}
      title="Raccontaci come studi"
      subtitle="Il piano si adatta al tuo tempo reale, non a quello ideale."
      footer={<Button label="Continua" onPress={next} />}>
      <Group title="Quanto tempo hai al giorno">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
          {DAILY_OPTIONS.map((minutes) => (
            <Chip
              key={minutes}
              label={formatDuration(minutes)}
              selected={preferences.dailyMinutes === minutes}
              onPress={() => setPreferences({ dailyMinutes: minutes })}
            />
          ))}
        </View>
      </Group>

      <Group title="Giorni in cui preferisci studiare">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
          {WEEK.map((day) => (
            <Chip
              key={day}
              label={WEEKDAY_LABELS[day]}
              selected={preferences.preferredDays.includes(day)}
              onPress={() => toggleDay(day)}
            />
          ))}
        </View>
      </Group>

      <DateField
        label="Data obiettivo"
        placeholder="Nessuna data — scegline una"
        hint="Entro quando vuoi essere pronto. Facoltativa."
        value={targetDate}
        onChange={setTargetDate}
        onClear={() => setTargetDate(null)}
        minimumDate={new Date()}
        accessibilityLabel="Scegli la data entro cui vuoi essere pronto"
      />

      <Group title="La tua priorità">
        <View style={{ gap: theme.spacing.sm }}>
          {PRIORITIES.map((priority) => (
            <View key={priority.value} style={{ gap: theme.spacing.xs }}>
              <View style={{ flexDirection: 'row' }}>
                <Chip
                  label={priority.label}
                  selected={preferences.priority === priority.value}
                  onPress={() => setPreferences({ priority: priority.value })}
                />
              </View>
              {preferences.priority === priority.value ? (
                <Text variant="caption" tone="muted">
                  {priority.hint}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      </Group>
    </StepLayout>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const theme = useTheme();

  return (
    <View style={{ gap: theme.spacing.md }}>
      <Text variant="label" tone="muted" style={{ textTransform: 'uppercase' }}>
        {title}
      </Text>
      {children}
    </View>
  );
}
