import { Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Button } from '@/components/ui/button';
import { FadeIn } from '@/components/ui/fade-in';
import { HeroScene } from '@/components/ui/hero';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { DrawnLogo } from '@/features/onboarding/a-drawn-logo';
import { SpiralMark } from '@/features/onboarding/a-aurey-parts';
import { useOnboarding } from '@/features/onboarding/onboarding-context';
import { ErrorLine, Glyph, formatShortDate, type GlyphName } from '@/features/onboarding/onboarding-ui';
import { markOnboardingCompleted } from '@/features/onboarding/status-store';
import { StepLayout } from '@/features/onboarding/step-layout';
import { useTheme } from '@/hooks/use-theme';
import { completeOnboarding } from '@/services/onboarding.service';
import type { Weekday } from '@/types';
import { WEEKDAY_LABELS, formatDuration } from '@/utils/date';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Monday first, the order the summary reads in. */
const WEEK: Weekday[] = [1, 2, 3, 4, 5, 6, 0];
const DEFAULT_DAYS = 'Lun · Mar · Mer · Gio · Ven';

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export default function ReadyStep() {
  const theme = useTheme();
  const { setup, preferences } = useOnboarding();
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const usesDemo = setup.courses.length === 0 && setup.exams.length === 0;

  // A ref, not `saving`: two quick taps can run before the state re-renders.
  const buildingRef = useRef(false);

  const build = async () => {
    if (buildingRef.current) return;
    buildingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      await completeOnboarding({ setup, preferences });
      // The plan is saved; the status flip waits for "Apri Examly" so the
      // confirmation gets its moment.
      setDone(true);
    } catch {
      setError('Non siamo riusciti a salvare i dati. Riprova.');
      buildingRef.current = false;
      setSaving(false);
    }
  };

  // Flipping the status swaps the protected route groups in the root
  // layout: the router lands on Home and onboarding leaves the history,
  // so Android back cannot return here.
  if (done) return <DoneScene />;

  const days = WEEK.filter((day) => preferences.preferredDays.includes(day))
    .map((day) => WEEKDAY_LABELS[day])
    .join(' · ');

  const rows: { icon: GlyphName; label: string; value: string }[] = [
    {
      icon: 'doc',
      label: 'Semestre',
      value: usesDemo
        ? 'Semestre di esempio'
        : [
            plural(setup.courses.length, 'corso', 'corsi'),
            plural(setup.exams.length, 'esame', 'esami'),
            plural(setup.deadlines.length, 'scadenza', 'scadenze'),
          ].join(' · '),
    },
    { icon: 'clock', label: 'Tempo al giorno', value: formatDuration(preferences.dailyMinutes) },
    { icon: 'calendar', label: 'Giorni', value: days || DEFAULT_DAYS },
  ];
  if (preferences.targetDate) {
    rows.push({ icon: 'check', label: 'Pronto entro', value: formatShortDate(preferences.targetDate) });
  }

  return (
    <StepLayout
      step={6}
      title="Sei pronto"
      subtitle="Examly trasformerà il tuo semestre in un piano chiaro ogni giorno."
      aside={<CheckBadge />}
      footer={
        <>
          {error ? <ErrorLine message={error} /> : null}
          <View style={{ position: 'relative' }}>
            <Button
              size="large"
              label={saving ? 'Sto costruendo il piano…' : 'Costruisci il mio piano'}
              // The board's own plan glyph (lines + check), not the icon set's. The 2 pt margin makes
              // Button's 8 pt gap the board's 10.
              leading={
                <View style={{ marginRight: 2 }}>
                  <Glyph name="plan" size={22} color={theme.colors.onAccentFill} strokeWidth={1.9} />
                </View>
              }
              disabled={saving}
              onPress={build}
            />
            {saving ? <Sweep /> : null}
          </View>
        </>
      }>
      <View
        style={{
          backgroundColor: theme.colors.card,
          borderWidth: theme.borderWidth.hairline,
          borderColor: theme.colors.border,
          borderRadius: theme.radius.panel,
          boxShadow: theme.elevation.card,
          paddingVertical: 20,
          paddingHorizontal: 18,
          gap: 18,
        }}>
        {rows.map((row, index) => (
          <FadeIn key={row.label} delay={260 + index * 80}>
            <SummaryRow icon={row.icon} label={row.label} value={row.value} />
          </FadeIn>
        ))}
      </View>

      {usesDemo ? (
        <FadeIn delay={560}>
          <View
            style={{
              backgroundColor: theme.colors.muted,
              borderRadius: theme.radius.lg,
              paddingVertical: 14,
              paddingHorizontal: theme.spacing.lg,
              gap: theme.spacing.xs,
            }}>
            <Text
              style={{
                ...theme.typeV2.sectionLabel,
                fontFamily: theme.fontFamily.semibold,
                color: theme.colors.textSubtle,
              }}>
              DATI DI ESEMPIO
            </Text>
            <Text style={{ ...theme.typeV2.bodySmall, color: theme.colors.textMuted }}>
              Non hai aggiunto corsi: partiamo da un semestre dimostrativo. Potrai sostituirlo con i tuoi
              esami quando vuoi.
            </Text>
          </View>
        </FadeIn>
      ) : null}

      <FadeIn delay={640} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <SpiralMark size={26} color={theme.colors.accent} />
        <Text
          style={{
            ...theme.typeV2.bodySmall,
            color: theme.colors.textMuted,
            flex: 1,
          }}>
          Aurey ti aiuta su materie e app, quando vuoi.
        </Text>
      </FadeIn>
    </StepLayout>
  );
}

function SummaryRow({ icon, label, value }: { icon: GlyphName; label: string; value: string }) {
  const theme = useTheme();

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
      <View
        style={{
          width: 42,
          height: 42,
          borderRadius: theme.radius.base,
          backgroundColor: theme.colors.accentMuted,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Glyph
          name={icon}
          size={icon === 'check' ? 16 : 22}
          color={theme.colors.accent}
          strokeWidth={icon === 'check' ? 2.4 : 1.9}
        />
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={{ ...theme.typeV2.footnote, color: theme.colors.textSubtle }}>{label}</Text>
        <Text style={{ ...theme.typeV2.choiceTitle, color: theme.colors.text }}>{value}</Text>
      </View>
    </View>
  );
}

/** Light wash that crosses the button while the plan is being saved: 1500 ms, then it holds. */
// The board's own curve, cubic-bezier(.4, 0, .2, 1); no theme.motion easing matches it (`breath` is
// the symmetric ease-in-out), so it lives here rather than as a nearby-but-wrong token.
const SWEEP_EASING = Easing.bezier(0.4, 0, 0.2, 1);

function Sweep() {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(reducedMotion ? 1 : 0.04);

  useEffect(() => {
    if (reducedMotion) return;
    progress.set(withTiming(1, { duration: 1500, easing: SWEEP_EASING }));
    // Runs once at mount of this dedicated component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const style = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  return (
    // Clipped to the pill by its own wrapper, so the button's shadow is not cut.
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        borderRadius: theme.radius.pill,
        overflow: 'hidden',
      }}>
      {/* `divider` is white at 0.18, exactly the board's wash. */}
      <Animated.View style={[{ height: '100%', backgroundColor: theme.hero.divider }, style]} />
    </View>
  );
}

/** The 84 pt glass circle with the check that draws itself and a halo that fades out once. */
function CheckBadge() {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  // Settled from the first frame under reduced motion: halo at 1 is fully faded out.
  const halo = useSharedValue(reducedMotion ? 1 : 0);
  const pop = useSharedValue(reducedMotion ? 1 : 0);
  const draw = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) return;
    pop.set(withTiming(1, { duration: 360, easing: theme.motion.easing.press }));
    halo.set(withDelay(120, withTiming(1, { duration: 900, easing: theme.motion.easing.press })));
    draw.set(withDelay(160, withTiming(1, { duration: 420, easing: theme.motion.easing.out })));
    // Runs once at mount of this dedicated component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const haloStyle = useAnimatedStyle(() => ({
    opacity: 0.5 * (1 - halo.value),
    transform: [{ scale: 0.8 + 0.9 * halo.value }],
  }));
  const popStyle = useAnimatedStyle(() => ({
    opacity: pop.value,
    transform: [{ scale: 0.9 + 0.1 * pop.value }],
  }));
  const checkProps = useAnimatedProps(() => ({ strokeDashoffset: 30 * (1 - draw.value) }));

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: 84, height: 84, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={[
          {
            position: 'absolute',
            width: 84,
            height: 84,
            borderRadius: theme.radius.pill,
            backgroundColor: theme.hero.badgeHalo,
          },
          haloStyle,
        ]}
      />
      <Animated.View
        style={[
          {
            width: 84,
            height: 84,
            borderRadius: theme.radius.pill,
            backgroundColor: theme.hero.badgeFill,
            borderWidth: theme.borderWidth.medium,
            borderColor: theme.hero.badgeBorder,
            alignItems: 'center',
            justifyContent: 'center',
          },
          popStyle,
        ]}>
        <Svg width={40} height={40} viewBox="0 0 24 24" fill="none">
          <AnimatedPath
            d="M5 12.5l4.5 4.5L19 7.5"
            stroke={theme.hero.on}
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            strokeDasharray={30}
            animatedProps={checkProps}
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

/** Full-screen confirmation: the drawn mark, the promise, and the only way out of onboarding. */
function DoneScene() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  // The plan is saved: going back would land on the Aurey step and could run the
  // save again. Block Android back here; the iOS swipe is off via gestureEnabled.
  // (expo-router 56+ rejects `@react-navigation/native`, so no usePreventRemove.)
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => subscription.remove();
  }, []);

  return (
    <HeroScene halos="finale">
      <Stack.Screen options={{ gestureEnabled: false }} />
      <FadeIn
        duration={280}
        drift={0}
        style={{
          flex: 1,
          paddingHorizontal: theme.spacing.gutter,
          paddingBottom: insets.bottom + theme.spacing.gutter,
        }}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: theme.spacing.gutter }}>
          <DrawnLogo height={104} topInset={0} />
          <Text
            accessibilityRole="header"
            style={{ ...theme.typeV2.stepTitle, color: theme.hero.on, textAlign: 'center' }}>
            Il tuo piano è pronto
          </Text>
          <Text
            style={{
              ...theme.typeV2.lead,
              color: theme.hero.onMuted,
              textAlign: 'center',
              maxWidth: 270,
            }}>
            Da oggi ogni mattina saprai cosa studiare e quando.
          </Text>
        </View>
        <Button
          size="large"
          variant="onHero"
          shadow="none"
          label="Apri Examly"
          onPress={markOnboardingCompleted}
        />
      </FadeIn>
    </HeroScene>
  );
}
