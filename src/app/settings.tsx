import Constants from 'expo-constants';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';

import { ScreenScaffold } from '@/components/layout/screen-scaffold';
import { AureyMark } from '@/components/ui/aurey-mark';
import { FadeIn } from '@/components/ui/fade-in';
import { getHapticsEnabled, setHapticsEnabled } from '@/components/ui/haptics';
import { ListRow } from '@/components/ui/list-row';
import { ListSection } from '@/components/ui/list-section';
import { LoadingState } from '@/components/ui/loading-state';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { clearAureyThreads } from '@/features/aurey/aurey-store';
import { markOnboardingPending } from '@/features/onboarding/status-store';
import { useTheme, useThemeMode, type ThemeMode } from '@/hooks/use-theme';
import { getAIBackendBaseUrl } from '@/services/ai-config';
import { getNotificationsEnabled, setNotificationsEnabled } from '@/services/notifications.service';
import { resetOnboarding } from '@/services/onboarding.service';
import { getProfile } from '@/services/semester.service';
import { getPauseTimerForAurey, setPauseTimerForAurey } from '@/services/session-settings.service';
import type { StudentProfile } from '@/types';

const APPEARANCE_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'light', label: 'Chiaro' },
  { value: 'dark', label: 'Scuro' },
  { value: 'system', label: 'Automatico' },
];

export default function SettingsScreen() {
  const theme = useTheme();
  const { mode, setThemeMode } = useThemeMode();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [notifications, setNotifications] = useState(true);
  const [pauseForAurey, setPauseForAurey] = useState(false);
  const [haptics, setHaptics] = useState(true);

  const backendConfigured = Boolean(getAIBackendBaseUrl());

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        const [loadedProfile, loadedNotifications, loadedPauseForAurey, loadedHaptics] = await Promise.all([
          getProfile(),
          getNotificationsEnabled(),
          getPauseTimerForAurey(),
          getHapticsEnabled(),
        ]);
        if (cancelled) return;
        setProfile(loadedProfile);
        setNotifications(loadedNotifications);
        setPauseForAurey(loadedPauseForAurey);
        setHaptics(loadedHaptics);
        setLoading(false);
      })();
      return () => {
        cancelled = true;
      };
    }, []),
  );

  const toggleNotifications = async (value: boolean) => {
    setNotifications(value);
    await setNotificationsEnabled(value);
  };

  const toggleHaptics = async (value: boolean) => {
    setHaptics(value);
    await setHapticsEnabled(value);
  };

  const togglePauseForAurey = async (value: boolean) => {
    setPauseForAurey(value);
    await setPauseTimerForAurey(value);
  };

  const confirmClearAureyThreads = () =>
    Alert.alert(
      'Cancellare le conversazioni con Aurey?',
      'Tutte le chat con Aurey verranno rimosse da questo dispositivo. Le tue materie e il tuo piano non cambiano.',
      [
        { text: 'Annulla', style: 'cancel' },
        { text: 'Cancella conversazioni', style: 'destructive', onPress: () => clearAureyThreads() },
      ],
    );

  const confirmReset = () =>
    Alert.alert(
      'Ricominciare da capo?',
      'Corsi, esami, scadenze e preferenze verranno cancellati da questo dispositivo.',
      [
        { text: 'Annulla', style: 'cancel' },
        {
          text: 'Cancella e ricomincia',
          style: 'destructive',
          onPress: async () => {
            await resetOnboarding();
            markOnboardingPending();
          },
        },
      ],
    );

  if (loading) {
    return <LoadingState label="Carico le impostazioni…" />;
  }

  return (
    <ScreenScaffold title="Impostazioni" showsBackButton>
      <FadeIn style={{ gap: theme.spacing.sm }}>
        <ListSection
          title="Aspetto"
          footer={
            mode === 'system'
              ? 'Segue il tema del dispositivo e cambia da solo quando lo cambi tu.'
              : mode === 'light'
                ? 'Tema chiaro fisso, indipendentemente dal dispositivo.'
                : 'Tema scuro fisso, indipendentemente dal dispositivo.'
          }>
          <View style={{ padding: theme.spacing.lg }}>
            <SegmentedControl
              accessibilityLabel="Aspetto"
              options={APPEARANCE_OPTIONS}
              value={mode}
              onChange={setThemeMode}
            />
          </View>
        </ListSection>
      </FadeIn>

      <FadeIn delay={40}>
        <ListSection
          title="Notifiche"
          footer="Un avviso quando una sessione è in programma. Solo una preferenza per ora: l'invio vero arriverà in una fase successiva.">
          <ListRow
            icon="clock"
            title="Promemoria di studio"
            toggle={{ value: notifications, onValueChange: toggleNotifications }}
          />
        </ListSection>
      </FadeIn>

      <FadeIn delay={60}>
        <ListSection title="Feedback aptico" footer="Una lieve vibrazione sulle conferme importanti: fine sessione, fine quiz, eliminazioni.">
          <ListRow
            icon="thumb-up"
            title="Feedback aptico"
            toggle={{ value: haptics, onValueChange: toggleHaptics }}
          />
        </ListSection>
      </FadeIn>

      <FadeIn delay={80}>
        <ListSection
          title="Aurey"
          footer={
            backendConfigured
              ? 'Quando parli con Aurey durante una sessione, per impostazione predefinita il timer continua a scorrere.'
              : 'Modalità demo: il backend AI non è collegato in questa build, Aurey risponde con contenuti dimostrativi.'
          }>
          <ListRow
            icon="clock"
            title="Metti in pausa il timer mentre parlo con Aurey"
            toggle={{ value: pauseForAurey, onValueChange: togglePauseForAurey }}
          />
          <ListRow leading={<AureyMark size={16} />} title="Modalità" value={backendConfigured ? 'Backend collegato' : 'Demo'} />
          <ListRow title="Cancella conversazioni" destructive onPress={confirmClearAureyThreads} />
        </ListSection>
      </FadeIn>

      <FadeIn delay={100}>
        <ListSection title="Piano" footer="Examly è gratuita. Il piano Free include un numero di messaggi Aurey al giorno.">
          <ListRow icon="check" title="Piano attuale" value="Free" />
        </ListSection>
      </FadeIn>

      <FadeIn delay={120}>
        <ListSection title="Account">
          <ListRow
            icon="user"
            title={profile?.name || 'Studente'}
            subtitle={profile?.university || 'Nessuna università impostata'}
            onPress={() => router.push('/profile')}
          />
        </ListSection>
      </FadeIn>

      <FadeIn delay={140}>
        <ListSection title="Dati">
          <ListRow title="Cancella i dati e ricomincia" destructive onPress={confirmReset} />
        </ListSection>
      </FadeIn>

      <FadeIn delay={160}>
        <ListSection title="Info">
          <ListRow title="Examly" value={`v${Constants.expoConfig?.version ?? '1.0.0'}`} />
        </ListSection>
      </FadeIn>
    </ScreenScaffold>
  );
}
