import { router, usePathname } from 'expo-router';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AureyMark } from '@/components/ui/aurey-mark';
import { FadeIn } from '@/components/ui/fade-in';
import { hapticFor } from '@/components/ui/haptics';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { PressableScale } from '@/components/ui/pressable-scale';
import { ProgressRing } from '@/components/ui/progress-ring';
import { Text } from '@/components/ui/text';
import { useAureyPresence } from '@/features/aurey/aurey-presence';
import { parseAureyScreenContext } from '@/features/aurey/aurey-routing';
import { StartDurationPicker } from '@/features/session/start-duration-picker';
import { formatTimerClock, type FocusTimerPhase } from '@/features/timer/focus-timer';
import { useFocusTimer } from '@/features/timer/use-focus-timer';
import { useTheme } from '@/hooks/use-theme';
import { formatDuration } from '@/utils/date';

const DEFAULT_MINUTES = 25;
const DIAL = 264;
const SIDE_BUTTON = 56;
const MAIN_BUTTON = 80;

const STATUS: Record<FocusTimerPhase, string> = {
  idle: 'Concentrazione',
  running: 'Concentrazione',
  paused: 'In pausa',
  done: 'Tempo finito',
};

const MAIN_LABEL: Record<FocusTimerPhase, string> = {
  idle: 'Avvia',
  running: 'Metti in pausa',
  paused: 'Riprendi',
  done: 'Ricomincia',
};

/**
 * A free focus timer: pick a length, start, pause, reset. Aurey sits where a settings button
 * would, and opens her half sheet over the page (the same sheet as the orb and the bubble).
 *
 * It is a page-scoped stopwatch on purpose: it does not create study sessions, does not count in
 * the statistics and stops if the page is closed. The session timer (from a topic) is still the
 * one that records study time.
 */
export default function TimerScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const presence = useAureyPresence();
  // The host instance, not `View` itself: in RN 0.88 `View` is a function component.
  const aureyRef = useRef<ComponentRef<typeof View>>(null);
  const [minutes, setMinutes] = useState(DEFAULT_MINUTES);
  const timer = useFocusTimer(DEFAULT_MINUTES * 60, () => void hapticFor('completed'));

  const inRun = timer.phase === 'running' || timer.phase === 'paused';

  const chooseLength = (next: number) => {
    setMinutes(next);
    timer.setLength(next * 60);
  };

  const openAurey = () => {
    void hapticFor('menuOpened');
    if (!presence) {
      router.push('/assistant');
      return;
    }
    // Measured at the tap, like the orb: the sheet grows out of this button.
    aureyRef.current?.measureInWindow((x, y, width, height) => {
      presence.openSheet({
        origin: { x: x + width / 2, y: y + height / 2, size: width },
        screenContext: parseAureyScreenContext(pathname),
      });
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: insets.top + 9,
          paddingHorizontal: theme.spacing.gutter,
          paddingBottom: insets.bottom + 32,
          gap: 28,
        }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', height: 44 }}>
          <IconButton
            icon="chevron-left"
            label="Indietro"
            tone="neutral"
            diameter={44}
            size={20}
            strokeWidth={2}
            onPress={() => router.back()}
          />
          <Text
            accessibilityRole="header"
            style={{ ...theme.typeV2.sheetTitle, color: theme.colors.text, flex: 1, textAlign: 'center' }}>
            Timer
          </Text>
          <View style={{ width: 44 }} />
        </View>

        {/* Siblings on purpose: FadeIn entrances add up when nested. */}
        <FadeIn style={{ alignItems: 'center', gap: 8 }}>
          <Text style={{ ...theme.typeV2.pageTitle, color: theme.colors.text, textAlign: 'center' }}>
            Una cosa alla volta
          </Text>
          <Text
            style={{
              ...theme.typeV2.body,
              color: theme.colors.textMuted,
              textAlign: 'center',
              maxWidth: 300,
            }}>
            Scegli quanto vuoi concentrarti, avvia il timer e tieni da parte il resto.
          </Text>
        </FadeIn>

        <FadeIn delay={60} style={{ alignItems: 'center' }}>
          <View
            accessible
            accessibilityRole="timer"
            accessibilityLabel={`${STATUS[timer.phase]}, ${formatTimerClock(timer.remainingSeconds)} rimanenti`}
            style={{
              width: DIAL + 24,
              height: DIAL + 24,
              borderRadius: theme.radius.pill,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: theme.colors.card,
              borderWidth: theme.borderWidth.hairline,
              borderColor: theme.colors.border,
              boxShadow: theme.elevation.capsule,
            }}>
            <ProgressRing
              value={timer.remainingShare}
              size={DIAL}
              strokeWidth={14}
              durationMs={900}
              label={
                <View style={{ alignItems: 'center', gap: 2 }}>
                  <Text style={{ ...theme.typeV2.eyebrow, color: theme.colors.textMuted }}>
                    {STATUS[timer.phase]}
                  </Text>
                  <Text
                    style={{
                      ...theme.typeV2.dialCountdown,
                      color: timer.phase === 'done' ? theme.colors.textSubtle : theme.colors.accent,
                      fontVariant: ['tabular-nums'],
                    }}>
                    {formatTimerClock(timer.remainingSeconds)}
                  </Text>
                  <Text style={{ ...theme.typeV2.meta, color: theme.colors.textSubtle }}>
                    {formatDuration(Math.round(timer.totalSeconds / 60))}
                  </Text>
                </View>
              }
            />
          </View>
        </FadeIn>

        <FadeIn
          delay={120}
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 28 }}>
          <RoundButton
            label="Azzera"
            size={SIDE_BUTTON}
            disabled={timer.phase === 'idle'}
            onPress={() => {
              void hapticFor('stateChanged');
              timer.reset();
            }}>
            <Icon name="reset" size={22} strokeWidth={2} color={theme.colors.accent} />
          </RoundButton>

          <RoundButton
            label={MAIN_LABEL[timer.phase]}
            size={MAIN_BUTTON}
            primary
            onPress={() => {
              void hapticFor('stateChanged');
              timer.toggle();
            }}>
            <Icon
              name={timer.phase === 'running' ? 'pause' : 'play'}
              size={30}
              strokeWidth={2.4}
              color={theme.colors.onAccentFill}
            />
          </RoundButton>

          {/* Aurey takes the place of the settings button: her mark, never an icon from the set. */}
          <View ref={aureyRef} collapsable={false}>
            <RoundButton label="Chiedi ad Aurey" size={SIDE_BUTTON} onPress={openAurey}>
              <AureyMark size={26} decorative />
            </RoundButton>
          </View>
        </FadeIn>

        <FadeIn delay={160} style={{ gap: theme.spacing.md }}>
          <Text
            accessibilityRole="header"
            style={{
              ...theme.typeV2.sectionLabel,
              fontFamily: theme.fontFamily.semibold,
              letterSpacing: 0.88,
              textTransform: 'uppercase',
              color: theme.colors.textSubtle,
              paddingLeft: 4,
            }}>
            Durata
          </Text>
          {inRun ? (
            <Text style={{ ...theme.typeV2.footnote, color: theme.colors.textMuted, paddingLeft: 4 }}>
              {`${formatDuration(minutes)} per questo giro. Azzera per sceglierne un’altra.`}
            </Text>
          ) : (
            <StartDurationPicker value={minutes} onChange={chooseLength} />
          )}
          <Text
            style={{ ...theme.typeV2.meta, lineHeight: 17, color: theme.colors.textSubtle, paddingLeft: 4 }}>
            Il timer libero non salva sessioni e si ferma se chiudi questa pagina.
          </Text>
        </FadeIn>
      </ScrollView>
    </View>
  );
}

/** The three round controls under the dial; `primary` is the filled one in the middle. */
function RoundButton({
  label,
  size,
  primary = false,
  disabled = false,
  onPress,
  children,
}: {
  label: string;
  size: number;
  primary?: boolean;
  disabled?: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      style={{
        width: size,
        height: size,
        borderRadius: theme.radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: primary ? theme.colors.accentFill : theme.colors.accentMuted,
        boxShadow: primary ? theme.elevation.primary : undefined,
        opacity: disabled ? 0.4 : 1,
      }}>
      {children}
    </PressableScale>
  );
}
