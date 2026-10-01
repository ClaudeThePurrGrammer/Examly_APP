import { router } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { Logo } from '@/components/ui/logo';
import { Text } from '@/components/ui/text';
import { StepLayout } from '@/features/onboarding/step-layout';
import { useTheme } from '@/hooks/use-theme';

const PROMISES: { icon: IconName; text: string }[] = [
  { icon: 'calendar', text: 'Esami, lezioni e scadenze su una sola timeline.' },
  { icon: 'plan', text: 'Un piano di studio che si riprogramma da solo.' },
  { icon: 'progress', text: 'Preparazione misurata per argomento, non a ore.' },
];

export default function WelcomeStep() {
  const theme = useTheme();

  return (
    <StepLayout
      step={1}
      headerVisual={<Logo variant="icon" size={80} />}
      title="Benvenuto su Examly"
      subtitle="Il tuo sistema operativo universitario."
      footer={<Button label="Iniziamo" onPress={() => router.push('/onboarding/semestre')} />}>
      <View style={{ gap: theme.spacing.lg }}>
        {PROMISES.map((promise) => (
          <View
            key={promise.text}
            style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
            <Icon name={promise.icon} size={22} color={theme.colors.accent} />
            <Text variant="body" style={{ flex: 1 }}>
              {promise.text}
            </Text>
          </View>
        ))}
      </View>

      <Text variant="caption" tone="subtle">
        Bastano due minuti. Poi ogni mattina saprai cosa studiare e quando.
      </Text>
    </StepLayout>
  );
}
