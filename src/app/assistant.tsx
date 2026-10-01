import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AureyChatView } from '@/features/aurey/aurey-chat-view';
import type { AureyScreenContext, AureyThreadScope } from '@/features/aurey/aurey.types';
import { useTheme } from '@/hooks/use-theme';

/**
 * The fullscreen view of Aurey — reached from the sheet's "espandi" action
 * (`AureyBubble`'s "apri a schermo intero"), which passes along which thread it
 * was showing so this continues the *same* conversation instead of
 * starting a new one. No `scopeType`/`scopeId` params means the global
 * thread, e.g. when opened directly (Home → "Altro" → Aurey).
 */
export default function AssistantScreen() {
  const { scopeType, scopeId } = useLocalSearchParams<{ scopeType?: string; scopeId?: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const scope: AureyThreadScope =
    scopeType === 'exam' && scopeId
      ? { examId: scopeId }
      : scopeType === 'session' && scopeId
        ? { sessionId: scopeId }
        : 'global';

  const screenContext: AureyScreenContext =
    scopeType === 'exam' && scopeId
      ? { screen: 'esame', examId: scopeId }
      : scopeType === 'session' && scopeId
        ? { screen: 'sessione', sessionId: scopeId }
        : { screen: 'assistente' };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <AureyChatView
        scope={scope}
        screenContext={screenContext}
        // The navigation bar of this route is already titled "Aurey".
        showsHeader={false}
        keyboardVerticalOffset={insets.top}
        bottomInset={insets.bottom}
      />
    </View>
  );
}
