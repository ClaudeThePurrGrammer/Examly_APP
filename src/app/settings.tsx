import Constants from 'expo-constants';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DETAIL_HEADER_TOP_OFFSET, DetailScaffold } from '@/components/layout/detail-scaffold';
import { ConfirmSheet } from '@/components/ui/confirm-sheet';
import { FadeIn } from '@/components/ui/fade-in';
import { getHapticsEnabled, setHapticsEnabled } from '@/components/ui/haptics';
import { HeroHeader } from '@/components/ui/hero';
import { ListRow } from '@/components/ui/list-row';
import { ListSection } from '@/components/ui/list-section';
import { SceneState } from '@/components/ui/scene-state';
import { Text } from '@/components/ui/text';
import { REMINDERS } from '@/constants/copy';
import { clearAureyThreads } from '@/features/aurey/aurey-store';
import { signOut } from '@/features/auth/auth-actions';
import { useAuth } from '@/features/auth/auth-store';
import { markOnboardingPending } from '@/features/onboarding/status-store';
import { AppearanceTiles } from '@/features/settings/appearance-tiles';
import { DeleteAccountSheet } from '@/features/settings/delete-account-sheet';
import { AccountRow, SettingsSkeleton } from '@/features/settings/settings-parts';
import { useTheme, useThemeMode } from '@/hooks/use-theme';
import { getAIBackendBaseUrl } from '@/services/ai-config';
import {
  disableReminders,
  enableReminders,
  getRemindersState,
  scheduleTestReminder,
} from '@/services/notifications.service';
import { resetOnboarding } from '@/services/onboarding.service';
import { getProfile } from '@/services/semester.service';
import { getPauseTimerForAurey, setPauseTimerForAurey } from '@/services/session-settings.service';
import type { StudentProfile } from '@/types';

type Confirm = 'aurey' | 'reset' | 'logout' | 'notifications-blocked' | null;

export default function SettingsScreen() {
  const theme = useTheme();
  const auth = useAuth();
  const insets = useSafeAreaInsets();
  const { mode, setThemeMode } = useThemeMode();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [notifications, setNotifications] = useState(false);
  const [pauseForAurey, setPauseForAurey] = useState(false);
  const [haptics, setHaptics] = useState(true);
  const [confirm, setConfirm] = useState<Confirm>(null);
  // A new key per opening: the delete sheet always starts again from its first step.
  const [deleteSheet, setDeleteSheet] = useState({ open: false, key: 0 });
  // Dev-only reminder check (see the "Prova promemoria" row); null until it is used.
  const [testNote, setTestNote] = useState<string | null>(null);

  const backendConfigured = Boolean(getAIBackendBaseUrl());

  const load = useCallback(async (isCancelled: () => boolean = () => false) => {
    try {
      const [loadedProfile, loadedNotifications, loadedPauseForAurey, loadedHaptics] = await Promise.all([
        getProfile(),
        getRemindersState(),
        getPauseTimerForAurey(),
        getHapticsEnabled(),
      ]);
      if (isCancelled()) return;
      setProfile(loadedProfile);
      setNotifications(loadedNotifications === 'on');
      setPauseForAurey(loadedPauseForAurey);
      setHaptics(loadedHaptics);
      setError(false);
    } catch {
      // Without this a rejected read left the spinner up forever.
      if (!isCancelled()) setError(true);
    } finally {
      if (!isCancelled()) setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      load(() => cancelled);
      return () => {
        cancelled = true;
      };
    }, [load]),
  );

  // Coming back from the phone's settings brings the app to the foreground without refocusing the
  // screen, so the toggle would still show the old permission. Reload then too.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void load();
    });
    return () => subscription.remove();
  }, [load]);

  const retry = () => {
    setError(false);
    setLoading(true);
    load();
  };

  const toggleNotifications = async (value: boolean) => {
    if (!value) {
      setNotifications(false);
      await disableReminders();
      return;
    }
    setNotifications(true); // optimistic: the permission prompt may take a while
    const result = await enableReminders();
    if (result === 'enabled') return;
    setNotifications(false); // denied: back to off, no scolding
    if (result === 'blocked') setConfirm('notifications-blocked');
  };

  const toggleHaptics = async (value: boolean) => {
    setHaptics(value);
    await setHapticsEnabled(value);
  };

  const togglePauseForAurey = async (value: boolean) => {
    setPauseForAurey(value);
    await setPauseTimerForAurey(value);
  };

  if (error) return <SceneState kind="error" onRetry={retry} />;

  return (
    <DetailScaffold overHeader>
      <FadeIn>
        <HeroHeader
          scene
          style={{
            paddingTop: insets.top + DETAIL_HEADER_TOP_OFFSET,
            paddingHorizontal: 20,
            paddingBottom: 24,
            gap: 2,
          }}>
          <Text accessibilityRole="header" style={{ ...theme.typeV2.settingsTitle, color: theme.hero.on }}>
            Impostazioni
          </Text>
          <Text style={{ ...theme.typeV2.bodySmall, color: theme.hero.onMuted }}>
            Aspetto, notifiche e dati di Examly
          </Text>
        </HeroHeader>
      </FadeIn>

      {loading ? (
        <View style={{ paddingHorizontal: 20 }}>
          <SettingsSkeleton />
        </View>
      ) : (
        // Plain wrapper, not a FadeIn: each section below fades on its own, side by side.
        <View style={{ paddingHorizontal: 20, gap: 22 }}>
          <FadeIn style={{ gap: theme.spacing.sm }}>
            <SectionLabel>Aspetto</SectionLabel>
            <AppearanceTiles value={mode} onChange={setThemeMode} />
          </FadeIn>

          <FadeIn delay={40}>
            <ListSection v2 title="Notifiche" footer={REMINDERS.footer}>
              <ListRow
                tileSize="lg"
                icon="clock"
                title="Promemoria di studio"
                toggle={{ value: notifications, onValueChange: toggleNotifications }}
              />
            </ListSection>
          </FadeIn>

          <FadeIn delay={80}>
            <ListSection
              v2
              title="Feedback aptico"
              footer="Una lieve vibrazione sulle conferme importanti: fine sessione, fine quiz, eliminazioni.">
              <ListRow
                tileSize="lg"
                icon="thumb-up"
                title="Feedback aptico"
                toggle={{ value: haptics, onValueChange: toggleHaptics }}
              />
            </ListSection>
          </FadeIn>

          <FadeIn delay={120}>
            <ListSection
              v2
              title="Aurey"
              footer={
                backendConfigured
                  ? 'Quando parli con Aurey durante una sessione, per impostazione predefinita il timer continua a scorrere.'
                  : 'Modalità demo: il backend AI non è collegato in questa build, Aurey risponde con contenuti dimostrativi.'
              }>
              <ListRow
                tileSize="lg"
                icon="clock"
                title="Metti in pausa il timer mentre parlo con Aurey"
                toggle={{ value: pauseForAurey, onValueChange: togglePauseForAurey }}
              />
              <ListRow
                tileSize="lg"
                icon="sparkle"
                title="Modalità"
                value={backendConfigured ? 'Backend collegato' : 'Demo'}
              />
              {/* New row proposed by the board; not in the pre-v2 screen. */}
              <ListRow
                tileSize="lg"
                icon="sparkle"
                title="Personalizza Aurey"
                onPress={() => router.push('/assistant-style')}
              />
              <ListRow
                tileSize="lg"
                icon="lock"
                title="AI gratuita"
                subtitle="Il tuo account OpenRouter e i materiali"
                // A new route: the typed-routes list catches up the next time Expo starts.
                onPress={() => router.push('/ai-gratuita' as Href)}
              />
              <ListRow
                tileSize="lg"
                icon="trash"
                title="Cancella conversazioni"
                destructive
                tone="warm"
                onPress={() => setConfirm('aurey')}
              />
            </ListSection>
          </FadeIn>

          <FadeIn delay={160}>
            <ListSection
              v2
              title="Piano"
              footer="Examly è gratuita. Il piano Free include un numero di messaggi Aurey al giorno.">
              <ListRow tileSize="lg" icon="check" title="Piano attuale" value="Free" />
            </ListSection>
          </FadeIn>

          <FadeIn delay={200} style={{ gap: theme.spacing.sm }}>
            <SectionLabel>Account</SectionLabel>
            <AccountRow
              name={profile?.name || 'Studente'}
              subtitle={profile?.university || 'Nessuna università impostata'}
              onPress={() => router.push('/profile')}
            />
            <ListSection v2>
              <ListRow
                tileSize="lg"
                icon="user"
                title="Esci dall’account"
                subtitle={auth.email ?? undefined}
                onPress={() => setConfirm('logout')}
              />
              <ListRow
                tileSize="lg"
                icon="trash"
                title="Elimina account"
                destructive
                tone="warm"
                onPress={() => setDeleteSheet((current) => ({ open: true, key: current.key + 1 }))}
              />
            </ListSection>
          </FadeIn>

          <FadeIn delay={240}>
            <ListSection v2 title="Dati">
              <ListRow
                tileSize="lg"
                icon="trash"
                title="Cancella i dati e ricomincia"
                destructive
                tone="warm"
                onPress={() => setConfirm('reset')}
              />
            </ListSection>
          </FadeIn>

          <FadeIn delay={280}>
            <ListSection v2 title="Info">
              <ListRow v2 title="Examly" value={`v${Constants.expoConfig?.version ?? '1.0.0'}`} />
              {/* Development builds only: lets a real phone prove permission, channel and banner now. */}
              {__DEV__ ? (
                <ListRow
                  v2
                  title="Prova promemoria"
                  subtitle={testNote ?? 'Un avviso tra 10 secondi'}
                  onPress={async () => {
                    const sent = await scheduleTestReminder(10);
                    setTestNote(
                      sent
                        ? 'Programmato: chiudi l’app e aspetta 10 secondi'
                        : 'Accendi prima i promemoria di studio',
                    );
                  }}
                />
              ) : null}
            </ListSection>
          </FadeIn>
        </View>
      )}

      <ConfirmSheet
        visible={confirm === 'aurey'}
        onClose={() => setConfirm(null)}
        title="Cancellare le conversazioni con Aurey?"
        description="Tutte le chat con Aurey verranno rimosse da questo dispositivo. Le tue materie e il tuo piano non cambiano."
        confirmLabel="Cancella conversazioni"
        onConfirm={() => clearAureyThreads()}
      />
      <ConfirmSheet
        visible={confirm === 'logout'}
        onClose={() => setConfirm(null)}
        title="Uscire dall’account?"
        description="Tornerai alla schermata di accesso. I dati di studio restano su questo telefono finché non li cancelli."
        confirmLabel="Esci"
        onConfirm={() => signOut()}
      />
      <ConfirmSheet
        visible={confirm === 'notifications-blocked'}
        onClose={() => setConfirm(null)}
        title={REMINDERS.blocked.title}
        description={REMINDERS.blocked.description}
        confirmLabel={REMINDERS.blocked.confirm}
        cancelLabel={REMINDERS.blocked.cancel}
        onConfirm={() => void Linking.openSettings()}
      />
      <DeleteAccountSheet
        key={deleteSheet.key}
        visible={deleteSheet.open}
        onClose={() => setDeleteSheet((current) => ({ ...current, open: false }))}
      />
      <ConfirmSheet
        visible={confirm === 'reset'}
        onClose={() => setConfirm(null)}
        title="Ricominciare da capo?"
        description="Corsi, esami, scadenze e preferenze verranno cancellati da questo dispositivo."
        confirmLabel="Cancella e ricomincia"
        onConfirm={async () => {
          await resetOnboarding();
          markOnboardingPending();
        }}
      />
    </DetailScaffold>
  );
}

/** Same 11/600 uppercase label `ListSection v2` draws, for the blocks that aren't a ListSection. */
function SectionLabel({ children }: { children: string }) {
  const theme = useTheme();
  return (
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
      {children}
    </Text>
  );
}
