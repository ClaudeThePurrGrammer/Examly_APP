import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { DateField } from '@/components/ui/date-field';
import { FadeIn } from '@/components/ui/fade-in';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { RhythmCard } from '@/features/onboarding/a-rhythm-card';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
import { Appear, PillChip, SectionLabel, formatShortDate } from '@/features/onboarding/onboarding-ui';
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
    // The target date is optional and comes from a picker, so there is no
    // invalid value to reject — only "chosen" or "left empty".
    setPreferences({ targetDate });

    if (preferences.preferredDays.length === 0) {
      // Nothing to plan on: fall back to weekdays instead of blocking.
      setPreferences({ preferredDays: [1, 2, 3, 4, 5] });
    }

    router.push('/onboarding/aurey');
  };

  return (
    <StepLayout
      step={4}
      title="Raccontaci come studi"
      subtitle="Il piano si adatta al tuo tempo reale, non a quello ideale."
      // Skipping keeps the choices as they are (the defaults if untouched), with the same fallback.
      onSkip={next}
      footer={<Button size="large" label="Continua" onPress={next} />}>
      <FadeIn delay={140} style={{ gap: theme.spacing.md }}>
        <SectionLabel>Quanto tempo hai al giorno</SectionLabel>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
          {DAILY_OPTIONS.map((minutes) => (
            <PillChip
              key={minutes}
              label={formatDuration(minutes)}
              selected={preferences.dailyMinutes === minutes}
              onPress={() => setPreferences({ dailyMinutes: minutes })}
            />
          ))}
        </View>
      </FadeIn>

      <FadeIn delay={200} style={{ gap: theme.spacing.md }}>
        <SectionLabel>Giorni in cui preferisci studiare</SectionLabel>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {WEEK.map((day) => (
            <DayCell
              key={day}
              label={WEEKDAY_LABELS[day]}
              selected={preferences.preferredDays.includes(day)}
              onPress={() => toggleDay(day)}
            />
          ))}
        </View>
      </FadeIn>

      <FadeIn delay={260}>
        <RhythmCard dailyMinutes={preferences.dailyMinutes} days={preferences.preferredDays} />
      </FadeIn>

      <FadeIn delay={260}>
        <DateField
          label="Data obiettivo"
          placeholder="Nessuna data — scegline una"
          hint={
            targetDate
              ? `Pronto entro ${formatShortDate(targetDate)}.`
              : 'Entro quando vuoi essere pronto. Facoltativa.'
          }
          value={targetDate}
          onChange={setTargetDate}
          onClear={() => setTargetDate(null)}
          minimumDate={new Date()}
          accessibilityLabel="Scegli la data entro cui vuoi essere pronto"
        />
      </FadeIn>

      <FadeIn delay={260} style={{ gap: theme.spacing.md }}>
        <SectionLabel>La tua priorità</SectionLabel>
        <View style={{ gap: theme.spacing.sm }}>
          {PRIORITIES.map((priority) => (
            <PriorityRow
              key={priority.value}
              label={priority.label}
              hint={priority.hint}
              selected={preferences.priority === priority.value}
              onPress={() => setPreferences({ priority: priority.value })}
            />
          ))}
        </View>
      </FadeIn>
    </StepLayout>
  );
}

/** One of the seven day cells: 48 pt tall, 16 pt radius, equal width. */
function DayCell({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        flex: 1,
        height: 48,
        borderRadius: theme.radius.md,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: selected ? theme.colors.accentFill : theme.colors.card,
        borderWidth: theme.borderWidth.hairline,
        borderColor: selected ? theme.colors.accentFill : theme.colors.border,
        boxShadow: selected ? theme.elevation.primary : undefined,
      }}>
      <Text
        style={{
          ...theme.typeV2.eyebrow,
          fontFamily: theme.fontFamily.semibold,
          color: selected ? theme.colors.onAccentFill : theme.colors.text,
        }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Radio-style row: the hint shows only under the chosen priority. */
function PriorityRow({
  label,
  hint,
  selected,
  onPress,
}: {
  label: string;
  hint: string;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected, checked: selected }}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        paddingVertical: 14,
        paddingHorizontal: theme.spacing.lg,
        borderRadius: theme.radius.lg,
        borderWidth: theme.borderWidth.medium,
        borderColor: selected ? theme.colors.accent : theme.colors.border,
        backgroundColor: selected ? theme.colors.accentMuted : theme.colors.card,
      }}>
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: theme.radius.pill,
          borderWidth: theme.borderWidth.medium,
          // The board's unselected ring is #c9d3ce; `toggleOff` (#d3dbd6) is the nearest token,
          // slightly lighter, in the same "control is off" role.
          borderColor: selected ? theme.colors.accentFill : theme.colors.toggleOff,
          backgroundColor: selected ? theme.colors.accentFill : theme.colors.card,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {selected ? (
          <Icon name="check" size={14} strokeWidth={2.6} color={theme.colors.onAccentFill} />
        ) : null}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ ...theme.typeV2.choiceTitle, color: theme.colors.text }}>{label}</Text>
        {selected ? (
          <Appear y={-6} duration={260}>
            <Text style={{ ...theme.typeV2.footnote, color: theme.colors.textMuted }}>{hint}</Text>
          </Appear>
        ) : null}
      </View>
    </Pressable>
  );
}
