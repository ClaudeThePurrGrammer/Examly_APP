import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { FadeIn } from '@/components/ui/fade-in';
import { Text } from '@/components/ui/text';
import {
  HoldOrb,
  MenuItem,
  OrbAvatar,
  OrbScene,
  SpiralMark,
  TypingDots,
  WordReveal,
} from '@/features/onboarding/a-aurey-parts';
import { Appear, Panel, SectionLabel } from '@/features/onboarding/onboarding-ui';
import { StepLayout } from '@/features/onboarding/step-layout';
import { useTheme } from '@/hooks/use-theme';

/**
 * Canned examples: no network call during onboarding, and the section says so.
 * [Unverified] The questions are the board's; the answers are placeholders
 * that avoid any figure about the student's plan, since none exists yet.
 */
const SAMPLES = [
  {
    ask: 'Da dove inizio oggi?',
    answer: 'Partirei dall’esame più vicino: ti propongo prima l’argomento che è rimasto più indietro.',
  },
  {
    ask: 'Ho saltato una sessione, cosa faccio?',
    answer: 'Nessun problema: riequilibro il piano così non accumuli arretrati.',
  },
  {
    ask: 'Spiegami un argomento in 5 punti',
    answer: 'Dimmi quale: te lo riassumo in 5 punti e, se vuoi, ti preparo un breve quiz per verificarlo.',
  },
];

/** Time the typing dots last before the sample answer appears. */
const TYPING_MS = 1000;

export default function AureyStep() {
  const theme = useTheme();
  const [pick, setPick] = useState(-1);
  const [typing, setTyping] = useState(false);
  // Bumps on every question so both bubbles remount and replay their entrance.
  const [round, setRound] = useState(0);
  const [menu, setMenu] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const ask = (index: number) => {
    if (timer.current) clearTimeout(timer.current);
    setPick(index);
    setRound((value) => value + 1);
    setTyping(true);
    timer.current = setTimeout(() => setTyping(false), TYPING_MS);
  };

  const sample = pick >= 0 ? SAMPLES[pick] : null;

  return (
    <StepLayout
      step={5}
      title="Ti presentiamo Aurey"
      subtitle="Il tuo tutor dentro Examly. Ti aiuta su materie e app, quando vuoi."
      visual={<OrbScene />}
      titleDelay={200}
      onSkip={() => router.push('/onboarding/pronto')}
      footer={<Button size="large" label="Continua" onPress={() => router.push('/onboarding/pronto')} />}>
      <FadeIn delay={260} style={{ gap: theme.spacing.md }}>
        <SectionLabel>Prova a chiederle qualcosa</SectionLabel>
        <Panel style={{ borderRadius: theme.radius.panel, gap: theme.spacing.md }}>
          <View style={{ minHeight: 150, justifyContent: 'center', gap: theme.spacing.md }}>
            {sample ? (
              <View key={round} style={{ gap: theme.spacing.md }}>
                <Appear y={8} scale={0.97} duration={320} style={{ alignSelf: 'flex-end', maxWidth: '84%' }}>
                  <View
                    style={{
                      paddingVertical: 10,
                      paddingHorizontal: 14,
                      borderRadius: theme.radius.lg,
                      borderBottomRightRadius: theme.radius.bubbleTail,
                      backgroundColor: theme.colors.accentFill,
                    }}>
                    <Text style={{ ...theme.typeV2.body, lineHeight: 21, color: theme.colors.onAccentFill }}>
                      {sample.ask}
                    </Text>
                  </View>
                </Appear>
                <Appear y={8} scale={0.97} duration={320} delay={140}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                    <OrbAvatar size={28} markSize={18} />
                    <View
                      style={{
                        flex: 1,
                        paddingVertical: 10,
                        paddingHorizontal: 14,
                        borderRadius: theme.radius.lg,
                        borderBottomLeftRadius: theme.radius.bubbleTail,
                        backgroundColor: theme.colors.muted,
                      }}>
                      {typing ? <TypingDots /> : <WordReveal text={sample.answer} />}
                    </View>
                  </View>
                </Appear>
              </View>
            ) : (
              <View style={{ alignItems: 'center', gap: 10 }}>
                <SpiralMark size={40} color={theme.colors.accent} />
                <Text
                  style={{
                    ...theme.typeV2.bodySmall,
                    color: theme.colors.textSubtle,
                    textAlign: 'center',
                  }}>
                  Scegli una domanda qui sotto.
                </Text>
              </View>
            )}
          </View>

          <View
            style={{
              gap: theme.spacing.sm,
              paddingTop: 14,
              borderTopWidth: theme.borderWidth.hairline,
              borderTopColor: theme.colors.border,
            }}>
            {SAMPLES.map((item, index) => {
              const on = pick === index;
              return (
                <Pressable
                  key={item.ask}
                  accessibilityRole="button"
                  accessibilityLabel={item.ask}
                  accessibilityState={{ selected: on }}
                  onPress={() => ask(index)}
                  style={{
                    minHeight: 46,
                    paddingHorizontal: theme.spacing.lg,
                    borderRadius: theme.radius.pill,
                    justifyContent: 'center',
                    backgroundColor: on ? theme.colors.accentMuted : theme.colors.card,
                    borderWidth: theme.borderWidth.hairline,
                    borderColor: on ? theme.colors.accent : theme.colors.border,
                  }}>
                  <Text
                    style={{
                      ...theme.typeV2.bodySmall,
                      fontFamily: theme.fontFamily.semibold,
                      color: on ? theme.colors.accent : theme.colors.text,
                    }}>
                    {item.ask}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Panel>
        <Text style={{ ...theme.typeV2.meta, lineHeight: 17, color: theme.colors.textSubtle }}>
          Risposte di esempio.
        </Text>
      </FadeIn>

      <FadeIn delay={260} style={{ gap: theme.spacing.md }}>
        <SectionLabel>Sempre a portata di dito</SectionLabel>
        <Panel style={{ borderRadius: theme.radius.panel, paddingVertical: 18, gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.lg }}>
            <HoldOrb onMenuChange={setMenu} />
            <View style={{ flex: 1, gap: 3 }}>
              <Text
                style={{
                  ...theme.typeV2.sheetTitle,
                  // The board's card title is 17 pt; no 17 semibold token exists.
                  fontSize: 17,
                  lineHeight: 21,
                  letterSpacing: -0.255,
                  color: theme.colors.text,
                }}>
                Un tocco, ti risponde
              </Text>
              <Text style={{ ...theme.typeV2.bodySmall, color: theme.colors.textMuted }}>
                Tieni premuto: si aprono le opzioni.
              </Text>
            </View>
          </View>
          {menu ? (
            <Appear scale={0.95} duration={220} origin="left top">
              <View
                accessibilityRole="menu"
                accessibilityLabel="Opzioni di Aurey"
                style={{
                  backgroundColor: theme.colors.background,
                  borderWidth: theme.borderWidth.hairline,
                  borderColor: theme.colors.border,
                  borderRadius: theme.radius.card,
                  padding: 6,
                }}>
                <MenuItem icon="expand" label="Apri a schermo intero" />
                <MenuItem icon="sliders" label="Personalizza Aurey" />
              </View>
            </Appear>
          ) : null}
        </Panel>
      </FadeIn>
    </StepLayout>
  );
}
