import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { formSheetScreenOptions } from '@/components/layout/form-sheet-scaffold';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { signOut } from '@/features/auth/auth-actions';
import { startAuth, useAuth } from '@/features/auth/auth-store';
import { mustWaitForSync, resetSync, syncProfileOnSignIn } from '@/services/profile-sync.service';
import { startReminderSync } from '@/services/reminders-sync';
import { clearRemovedProviderData } from '@/services/legacy-cleanup';
import { AureyBubble } from '@/features/aurey/aurey-bubble';
import { AureyPresenceProvider } from '@/features/aurey/aurey-presence';
import {
  loadOnboardingStatus,
  markOnboardingCompleted,
  markOnboardingPending,
  useOnboardingStatus,
} from '@/features/onboarding/status-store';
import { ThemeProvider, ThemeTransitionOverlay, useThemeContext } from '@/features/theme/theme-context';
import { useTheme } from '@/hooks/use-theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  // ThemeProvider sits outside everything else so a mode change re-renders
  // the whole tree — including screens already on screen — with no restart.
  return (
    <ThemeProvider>
      <Navigation />
    </ThemeProvider>
  );
}

function Navigation() {
  const theme = useTheme();
  // Not `theme.isDark`: during a theme change the OS draws the glyphs on top of the old theme at the
  // top of the screen until the circle gets there, so the style is held back (see theme-context).
  const { statusBarOnDark } = useThemeContext();
  const onboarding = useOnboardingStatus();
  const auth = useAuth();
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    loadOnboardingStatus();
    startAuth();
  }, []);

  // Once per sign-in: bring the account's profile onto this phone (or send the phone's up if the account
  // has none yet). A phone that has never finished onboarding opens straight into the app when the
  // account already did.
  // A reset-password session is not a sign-in: until the new password is saved the app stays closed.
  const userId = auth.recovering ? null : auth.userId;
  // Which account the app may be shown for. When this phone already belongs to the signed-in account
  // the app opens at once and syncs in the background. When it does not (another account, a new
  // phone), a cover holds the student on a loading screen until that account's data has really
  // arrived: an empty Home must never show. `dataEpoch` remounts the screens afterwards, so they
  // read the data that has just been written instead of the empty copy they loaded behind the cover.
  const [syncedFor, setSyncedFor] = useState<string | null>(null);
  const [dataEpoch, setDataEpoch] = useState(0);
  const [syncFailed, setSyncFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!userId) {
      setSyncedFor(null);
      setSyncFailed(false);
      resetSync();
      return;
    }
    let cancelled = false;
    setSyncFailed(false);
    (async () => {
      const blocking = await mustWaitForSync(userId);
      if (cancelled) return;
      if (!blocking) setSyncedFor(userId);
      const patience = new Promise<null>((resolve) =>
        setTimeout(() => resolve(null), blocking ? 25000 : 60000),
      );
      const result = await Promise.race([syncProfileOnSignIn(userId), patience]);
      if (cancelled) return;
      if (blocking && !result?.reached) {
        setSyncFailed(true); // keep the cover: better a retry button than an empty Home
        return;
      }
      if (result?.wiped) markOnboardingPending(); // another account's data was removed: start clean
      if (result?.onboardingCompleted) markOnboardingCompleted();
      if (blocking) {
        // Remount only when the phone's data really changed; a brand-new account in the middle of the
        // onboarding must not be sent back to its first step.
        if (result?.wiped || result?.onboardingCompleted) setDataEpoch((epoch) => epoch + 1);
        setSyncedFor(userId);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, attempt]);

  // Reminders belong to a signed-in, onboarded student only: leaving either state stops the rescheduling
  // (logout clears what is already scheduled). The sync itself is a no-op until reminders are turned on.
  const remindersActive = auth.status === 'signedIn' && !auth.recovering && onboarding === 'completed';
  useEffect(() => (remindersActive ? startReminderSync() : undefined), [remindersActive]);

  // The "Provider di AI" feature was removed: clear the key and settings it may have left on this phone.
  useEffect(() => {
    void clearRemovedProviderData();
  }, []);

  const fontsReady = fontsLoaded || fontError !== null;
  const ready = fontsReady && onboarding !== 'loading' && auth.status !== 'loading';

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync();
    }
  }, [ready]);

  // Hold the splash screen rather than flashing a system-font frame or the
  // wrong first screen while the onboarding flag is being read.
  if (!ready) {
    return null;
  }

  const signedIn = auth.status === 'signedIn' && !auth.recovering;
  const onboarded = onboarding === 'completed';

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AureyPresenceProvider>
          <StatusBar style={statusBarOnDark ? 'light' : 'dark'} />
          {/*
          Native stack: real platform transitions, iOS swipe-back, and Android
          hardware back handled by the OS rather than re-implemented in JS.
        */}
          <Stack
            key={dataEpoch}
            screenOptions={{
              headerShown: true,
              headerBackButtonDisplayMode: 'minimal',
              headerTintColor: theme.colors.accent,
              headerStyle: { backgroundColor: theme.colors.background },
              headerTitleStyle: {
                ...theme.typography.heading,
                color: theme.colors.text,
              },
              headerShadowVisible: false,
              contentStyle: { backgroundColor: theme.colors.background },
            }}>
            {/*
            First launch: only onboarding is reachable. Once the flag flips, the
            guards swap and the router lands on Home with onboarding gone from
            history — the hardware back button cannot return to it.
          */}
            {/*
            Order matters: the first reachable screen is where the app opens. First launch: the
            onboarding, whose second step is the login. Onboarded but signed out (after "Esci", or on a
            new phone): the standalone login. `auth` stays reachable whenever there is no session, so the
            e-mail confirmation link (`examly://auth/callback`) also works in the middle of the onboarding.
          */}
            <Stack.Protected guard={!onboarded}>
              <Stack.Screen name="onboarding" options={{ headerShown: false }} />
            </Stack.Protected>

            <Stack.Protected guard={!signedIn}>
              <Stack.Screen name="auth" options={{ headerShown: false }} />
            </Stack.Protected>

            <Stack.Protected guard={signedIn && onboarded}>
              {/* The tab navigator owns its own headers. */}
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />

              {/* Both render their own `ScreenScaffold` header — see the note below. */}
              <Stack.Screen name="exam/[examId]" options={{ headerShown: false }} />
              <Stack.Screen name="topic/[topicId]" options={{ headerShown: false }} />
              <Stack.Screen
                name="session/[sessionId]"
                options={{
                  headerShown: false,
                  presentation: 'fullScreenModal',
                }}
              />
              {/* The quiz draws its own green header with the close button, in
                every state of the screen, so the native header stays off. */}
              <Stack.Screen
                name="quiz/[topicId]"
                options={{
                  headerShown: false,
                  presentation: 'fullScreenModal',
                }}
              />
              <Stack.Screen name="planner" options={{ headerShown: false }} />
              {/* Aurey draws its own green header with the glass back button. */}
              <Stack.Screen name="assistant" options={{ headerShown: false }} />
              <Stack.Screen name="assistant-style" options={{ headerShown: false }} />
              <Stack.Screen name="ai-gratuita" options={{ headerShown: false }} />
              {/*
              Every pushed page renders its own header via `ScreenScaffold`
              (large title that shrinks on scroll, plus its own back arrow,
              enabled explicitly with `showsBackButton`) — the native header
              must stay off or the screen shows two titles and two back arrows.
            */}
              {/* Reached from Calendario's route card — its own ScreenScaffold
                draws the title and the back arrow. */}
              <Stack.Screen name="agenda" options={{ headerShown: false }} />
              <Stack.Screen name="materials" options={{ headerShown: false }} />
              <Stack.Screen name="program" options={{ headerShown: false }} />
              <Stack.Screen name="settings" options={{ headerShown: false }} />
              <Stack.Screen name="profile" options={{ headerShown: false }} />
              <Stack.Screen name="paywall" options={{ headerShown: false }} />
              {/* The free focus timer draws its own header and its own door to Aurey. */}
              <Stack.Screen name="timer" options={{ headerShown: false }} />

              {/*
              Creation/edit flows are all the same form-sheet shape: a rounded,
              draggable sheet with its own Annulla/Salva bar (no native header —
              see FormSheetScaffold) instead of a full page.
            */}
              <Stack.Screen name="add/exam" options={formSheetScreenOptions(theme)} />
              <Stack.Screen name="add/task" options={formSheetScreenOptions(theme)} />
              <Stack.Screen name="add/course" options={formSheetScreenOptions(theme)} />
              <Stack.Screen name="add/topic" options={formSheetScreenOptions(theme)} />
              <Stack.Screen name="calendar-event/create" options={formSheetScreenOptions(theme)} />
              <Stack.Screen name="calendar-event/edit/[refId]" options={formSheetScreenOptions(theme)} />
              <Stack.Screen name="session/move/[sessionId]" options={formSheetScreenOptions(theme)} />
              <Stack.Screen name="session/start/[topicId]" options={formSheetScreenOptions(theme)} />
            </Stack.Protected>
          </Stack>

          {/*
          Aurey's floating bubble + panel, mounted once above the whole
          stack so it's the same instance across every screen — only
          reachable once onboarding is done. Which screens hide it is
          decided centrally in `aurey-routing.ts`, from the URL alone.
        */}
          {signedIn && onboarded ? <AureyBubble /> : null}

          {userId && syncedFor !== userId ? (
            <View
              pointerEvents="auto"
              style={[
                StyleSheet.absoluteFill,
                {
                  backgroundColor: theme.colors.background,
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: theme.spacing.lg,
                  paddingHorizontal: theme.spacing.gutter,
                },
              ]}>
              {syncFailed ? (
                <>
                  <Text
                    style={{
                      ...theme.typeV2.body,
                      color: theme.colors.text,
                      textAlign: 'center',
                    }}>
                    Non riesco a caricare i tuoi dati. Controlla la connessione e riprova.
                  </Text>
                  <Button label="Riprova" onPress={() => setAttempt((count) => count + 1)} />
                  <Button variant="text" label="Esci" onPress={() => void signOut()} />
                </>
              ) : (
                <ActivityIndicator color={theme.colors.accent} />
              )}
            </View>
          ) : null}

          {/* Last child, so the theme circle covers the stack, the tab bar
            and Aurey's bubble alike — see `theme-context.tsx`. */}
          <ThemeTransitionOverlay />
        </AureyPresenceProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
