import * as Clipboard from 'expo-clipboard';
import { memo } from 'react';
import { Alert, View } from 'react-native';

import { AureyMark } from '@/components/ui/aurey-mark';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { AureyActionCard, AureySuggestedRouteButton } from '@/features/aurey/aurey-action-card';
import { AureyMarkdown } from '@/features/aurey/aurey-markdown';
import { setMessageFeedback } from '@/features/aurey/aurey-feedback';
import type { AureyMessage } from '@/features/aurey/aurey.types';
import { useTheme } from '@/hooks/use-theme';

export type AureyMessageBubbleProps = {
  message: AureyMessage;
  /** Only for a failed assistant turn — re-sends the student's last message. */
  onRetry?: () => void;
};

/**
 * One bubble in the thread. Long press: copy, and — on Aurey's own replies
 * — "utile"/"non utile". Memoized: rendered via `FlatList` in
 * `AureyChatView`, and every streamed token updates the whole `messages`
 * array — without this, each token re-renders every bubble in the thread,
 * not just the one currently streaming.
 */
export const AureyMessageBubble = memo(function AureyMessageBubble({
  message,
  onRetry,
}: AureyMessageBubbleProps) {
  const theme = useTheme();
  const isUser = message.role === 'user';
  const isError = message.status === 'error';

  const handleLongPress = () => {
    if (!message.content) return;

    const buttons = [
      { text: 'Copia', onPress: () => void Clipboard.setStringAsync(message.content) },
      ...(isUser
        ? []
        : [
            { text: 'Utile', onPress: () => void setMessageFeedback(message.id, 'useful') },
            { text: 'Non utile', onPress: () => void setMessageFeedback(message.id, 'not-useful') },
          ]),
      { text: 'Annulla', style: 'cancel' as const },
    ];

    Alert.alert('Messaggio', undefined, buttons);
  };

  return (
    <View
      style={{
        alignSelf: isUser ? 'flex-end' : 'flex-start',
        maxWidth: '85%',
        gap: theme.spacing.xs,
      }}>
      <PressableScale
        onLongPress={handleLongPress}
        delayLongPress={350}
        style={{
          backgroundColor: isUser ? theme.colors.accent : theme.colors.card,
          borderWidth: isUser ? 0 : theme.borderWidth.hairline,
          borderColor: isError ? theme.colors.danger : theme.colors.border,
          borderRadius: theme.radius.md,
          paddingVertical: theme.spacing.md,
          paddingHorizontal: theme.spacing.lg,
        }}>
        {isUser ? (
          <Text variant="body" tone="onAccent">
            {message.content}
          </Text>
        ) : isError ? (
          <Text variant="body" style={{ color: theme.colors.danger }}>
            {message.content || 'Qualcosa è andato storto.'}
          </Text>
        ) : message.status === 'streaming' && message.content === '' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
            <AureyMark size={16} thinking />
            <Text variant="caption" tone="muted">
              Aurey sta scrivendo…
            </Text>
          </View>
        ) : (
          <AureyMarkdown content={message.content} />
        )}
      </PressableScale>

      {!isUser && message.status === 'done' && message.action ? (
        <AureyActionCard args={message.action} />
      ) : null}
      {!isUser && message.status === 'done' && message.suggestedRoute ? (
        <AureySuggestedRouteButton suggestedRoute={message.suggestedRoute} />
      ) : null}

      {isError && onRetry ? (
        <PressableScale
          onPress={onRetry}
          accessibilityRole="button"
          accessibilityLabel="Riprova"
          hitSlop={12}
          style={{ alignSelf: isUser ? 'flex-end' : 'flex-start' }}>
          <Text variant="caption" tone="accent">
            Riprova
          </Text>
        </PressableScale>
      ) : null}
    </View>
  );
});
