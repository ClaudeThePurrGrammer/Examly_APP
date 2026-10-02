import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { formSheetScreenOptions } from '@/components/layout/form-sheet-scaffold';
import { BackButton } from '@/components/ui/back-button';
import { AureyBubble } from '@/features/aurey/aurey-bubble';
import { AureyPresenceProvider } from '@/features/aurey/aurey-presence';
import { loadOnboardingStatus, useOnboardingStatus } from '@/features/onboarding/status-store';
import { ThemeProvider, ThemeTransitionOverlay } from '@/features/theme/theme-context';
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
  const onboarding = useOnboardingStatus();
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    loadOnboardingStatus();
  }, []);

  const fontsReady = fontsLoaded || fontError !== null;
  const ready = fontsReady && onboarding !== 'loading';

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

  const onboarded = onboarding === 'completed';

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AureyPresenceProvider>
        <StatusBar style={theme.isDark ? 'light' : 'dark'} />
        {/*
          Native stack: real platform transitions, iOS swipe-back, and Android
          hardware back handled by the OS rather than re-implemented in JS.
        */}
        <Stack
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
          <Stack.Protected guard={!onboarded}>
            <Stack.Screen name="onboarding" options={{ headerShown: false }} />
          </Stack.Protected>

          <Stack.Protected guard={onboarded}>
            {/* The tab navigator owns its own headers. */}
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />

            {/* Both render their own `ScreenScaffold` header — see the note below. */}
            <Stack.Screen name="exam/[examId]" options={{ headerShown: false }} />
            <Stack.Screen name="topic/[topicId]" options={{ headerShown: false }} />
            <Stack.Screen
              name="session/[sessionId]"
              options={{ headerShown: false, presentation: 'fullScreenModal' }}
            />
            {/* A fullScreenModal gets no back button from the stack: this
                route supplies the app's own, in every state of the screen. */}
            <Stack.Screen
              name="quiz/[topicId]"
              options={{
                title: 'Quiz',
                presentation: 'fullScreenModal',
                headerLeft: () => <BackButton />,
              }}
            />
            <Stack.Screen name="planner" options={{ headerShown: false }} />
            <Stack.Screen name="assistant" options={{ title: 'Aurey' }} />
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
            <Stack.Screen name="settings" options={{ headerShown: false }} />
            <Stack.Screen name="profile" options={{ headerShown: false }} />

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
        {onboarded ? <AureyBubble /> : null}

        {/* Last child, so the light/dark wash covers the stack, the tab bar
            and Aurey's bubble alike — see `theme-context.tsx`. */}
        <ThemeTransitionOverlay />
        </AureyPresenceProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
