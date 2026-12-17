import { router } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { FadeIn } from '@/components/ui/fade-in';
import { Text } from '@/components/ui/text';
import { DrawnLogo } from '@/features/onboarding/a-drawn-logo';
import { Glyph, type GlyphName } from '@/features/onboarding/onboarding-ui';
import { StepLayout } from '@/features/onboarding/step-layout';
import { useTheme } from '@/hooks/use-theme';

const PROMISES: { icon: GlyphName; text: string; delay: number }[] = [
  { icon: 'calendar', text: 'Esami, lezioni e scadenze su una sola timeline.', delay: 520 },
  { icon: 'plan', text: 'Un piano di studio che si riprogramma da solo.', delay: 610 },
  { icon: 'progress', text: 'Preparazione misurata per argomento, non a ore.', delay: 700 },
];

export default function WelcomeStep() {
  const theme = useTheme();

  return (
    <StepLayout
      step={1}
      welcome={
        <>
          <DrawnLogo height={112} />
          {/* Sibling of the sheet's entrances, never nested in them: entrances would add up. */}
          <FadeIn delay={420} style={{ gap: theme.spacing.sm, alignItems: 'center' }}>
            <Text
              accessibilityRole="header"
              style={{ ...theme.typeV2.settingsTitle, color: theme.hero.on, textAlign: 'center' }}>
              Benvenuto su Examly
            </Text>
            <Text
              style={{
                ...theme.typeV2.body,
                fontSize: 17,
                lineHeight: 24,
                color: theme.hero.onMuted,
                textAlign: 'center',
              }}>
              Il tuo sistema operativo universitario.
            </Text>
          </FadeIn>
        </>
      }
      footer={<Button size="large" label="Iniziamo" onPress={() => router.push('/onboarding/accesso')} />}>
      <View style={{ gap: 22 }}>
        {PROMISES.map((promise) => (
          <FadeIn
            key={promise.text}
            delay={promise.delay}
            style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.lg }}>
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: theme.radius.md,
                backgroundColor: theme.colors.accentMuted,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Glyph name={promise.icon} size={22} color={theme.colors.accent} />
            </View>
            <Text
              style={{
                ...theme.typeV2.lead,
                fontFamily: theme.fontFamily.medium,
                color: theme.colors.text,
                flex: 1,
              }}>
              {promise.text}
            </Text>
          </FadeIn>
        ))}
      </View>
      <FadeIn delay={820}>
        <Text style={{ ...theme.typeV2.bodySmall, color: theme.colors.textSubtle }}>
          Bastano due minuti. Poi ogni mattina saprai cosa studiare e quando.
        </Text>
      </FadeIn>
    </StepLayout>
  );
}
