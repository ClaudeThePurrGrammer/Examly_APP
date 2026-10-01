import { useState } from 'react';
import { View } from 'react-native';

import { AureyMark } from '@/components/ui/aurey-mark';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Surface } from '@/components/ui/surface';
import { Text } from '@/components/ui/text';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
import { markOnboardingCompleted } from '@/features/onboarding/status-store';
import { StepLayout } from '@/features/onboarding/step-layout';
import { useTheme } from '@/hooks/use-theme';
import { completeOnboarding } from '@/services/onboarding.service';
import type { Weekday } from '@/types';
import { WEEKDAY_LABELS, formatDuration, toDisplayDate } from '@/utils/date';

export default function ReadyStep() {
  const theme = useTheme();
  const { setup, preferences } = useOnboarding();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const usesDemo = setup.courses.length === 0 && setup.exams.length === 0;

  const build = async () => {
    setSaving(true);
    setError(null);
    try {
      await completeOnboarding({ setup, preferences });
      // Flipping the status swaps the protected route groups in the root
      // layout: the router lands on Home and onboarding leaves the history,
      // so Android back cannot return here.
      markOnboardingCompleted();
    } catch {
      setError('Non siamo riusciti a salvare i dati. Riprova.');
      setSaving(false);
    }
  };

  const week: Weekday[] = [1, 2, 3, 4, 5, 6, 0];
  const days = week
    .filter((day) => preferences.preferredDays.includes(day))
    .map((day) => WEEKDAY_LABELS[day])
    .join(' · ');

  return (
    <StepLayout
      step={4}
      title="Sei pronto"
      subtitle="Examly trasformerà il tuo semestre in un piano chiaro ogni giorno."
      footer={
        <>
          {error ? (
            <Text variant="caption" style={{ color: theme.colors.danger }}>
              {error}
            </Text>
          ) : null}
          <Button
            label={saving ? 'Sto costruendo il piano…' : 'Costruisci il mio piano'}
            icon="plan"
            disabled={saving}
            onPress={build}
          />
        </>
      }>
      <Surface style={{ gap: theme.spacing.md }}>
        <SummaryRow
          icon="exam"
          label="Semestre"
          value={
            usesDemo
              ? 'Semestre di esempio'
              : `${setup.courses.length} corsi · ${setup.exams.length} esami · ${setup.deadlines.length} scadenze`
          }
        />
        <SummaryRow
          icon="clock"
          label="Tempo al giorno"
          value={formatDuration(preferences.dailyMinutes)}
        />
        <SummaryRow icon="calendar" label="Giorni" value={days || 'Lun · Mar · Mer · Gio · Ven'} />
        {preferences.targetDate ? (
          <SummaryRow
            icon="check"
            label="Pronto entro"
            value={toDisplayDate(preferences.targetDate)}
          />
        ) : null}
      </Surface>

      {usesDemo ? (
        <Surface variant="muted" style={{ gap: theme.spacing.xs }}>
          <Text variant="label" tone="subtle">
            DATI DI ESEMPIO
          </Text>
          <Text variant="caption" tone="muted">
            Non hai aggiunto corsi: partiamo da un semestre dimostrativo. Potrai sostituirlo con i
            tuoi esami quando vuoi.
          </Text>
        </Surface>
      ) : null}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
        <AureyMark size={20} />
        <Text variant="caption" tone="muted" style={{ flex: 1 }}>
          Aurey ti aiuta su materie e app, quando vuoi.
        </Text>
      </View>
    </StepLayout>
  );
}

function SummaryRow({
  icon,
  label,
  value,
}: {
  icon: 'exam' | 'clock' | 'calendar' | 'check';
  label: string;
  value: string;
}) {
  const theme = useTheme();

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
      <Icon name={icon} size={20} color={theme.colors.accent} />
      <View style={{ flex: 1 }}>
        <Text variant="caption" tone="muted">
          {label}
        </Text>
        <Text variant="bodyMedium">{value}</Text>
      </View>
    </View>
  );
}
