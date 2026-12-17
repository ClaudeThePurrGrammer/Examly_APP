import * as Clipboard from 'expo-clipboard';
import { memo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { AureyMark } from '@/components/ui/aurey-mark';
import { ContextMenuSheet, type ContextMenuAction } from '@/components/ui/context-menu-sheet';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { AureyActionCard, AureySuggestedRouteButton } from '@/features/aurey/aurey-action-card';
import { AureyMarkdown } from '@/features/aurey/aurey-markdown';
import { setMessageFeedback } from '@/features/aurey/aurey-feedback';
import type { AureyMessage } from '@/features/aurey/aurey.types';
import { useTheme } from '@/hooks/use-theme';

export type AureyMessageBubbleProps = {
  message: AureyMessage;
  /** Only for a failed assistant turn — regenerates the answer to the student's last message (no second question bubble). */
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
  const isWaiting = message.status === 'streaming' && message.content === '';
  // Only Aurey's actual answer is wider (92%) and lifted; the user's turn, a failed
  // turn and the "sta scrivendo" pill stay at the board's 85%, flat.
  const isReply = !isUser && !isError && !isWaiting;

  // The app's own menu sheet instead of a native Alert (the board has no system dialogs). The sheet is
  // mounted on the first long press and kept after that: a thread can hold 50 bubbles, and a closed
  // BottomSheet per bubble would cost shared values and listeners for nothing.
  const [menuMounted, setMenuMounted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLongPress = () => {
    if (!message.content) return;
    setMenuMounted(true);
    setMenuOpen(true);
  };

  const menuActions: ContextMenuAction[] = [
    { icon: 'copy', label: 'Copia', onPress: () => void Clipboard.setStringAsync(message.content) },
    ...(isUser
      ? []
      : ([
          {
            icon: 'thumb-up',
            label: 'Utile',
            onPress: () => void setMessageFeedback(message.id, 'useful'),
          },
          {
            icon: 'thumb-down',
            label: 'Non utile',
            onPress: () => void setMessageFeedback(message.id, 'not-useful'),
          },
        ] satisfies ContextMenuAction[])),
  ];

  return (
    <View
      style={{
        alignSelf: isUser ? 'flex-end' : 'flex-start',
        maxWidth: isReply ? '92%' : '85%',
        // Bubble -> its action card, route button or "Riprova": 12 on the board.
        gap: theme.spacing.md,
      }}>
      <PressableScale
        onLongPress={handleLongPress}
        delayLongPress={350}
        style={{
          backgroundColor: isUser ? theme.colors.accent : theme.colors.card,
          borderWidth: isUser ? 0 : theme.borderWidth.hairline,
          // AureyErrore: a failed turn is warm (not alarm-red) and the retry
          // is its own pill below, not a caption link.
          borderColor: isError ? theme.colors.warm : theme.colors.border,
          // The speaker's own corner is the small one (the bubble's tail).
          borderRadius: theme.radius.card,
          ...(isUser
            ? { borderBottomRightRadius: theme.radius.bubbleTail }
            : { borderBottomLeftRadius: theme.radius.bubbleTail }),
          // The answer's text is 15/22 and sits in 14/16; the others are 16/22 in 12/16.
          paddingVertical: isReply ? 14 : theme.spacing.md,
          paddingHorizontal: theme.spacing.lg,
          // The user's bubble has a green shadow on the board (0 8 18 -10 at 0.6) that no
          // elevation token matches; it stays flat until a token exists.
          ...(isReply ? { boxShadow: theme.elevation.card } : null),
        }}>
        {isUser ? (
          <Text style={{ ...theme.typeV2.bubble, color: theme.colors.onAccent }}>{message.content}</Text>
        ) : isError ? (
          <Text style={{ ...theme.typeV2.bubble, color: theme.colors.warm }}>
            {message.content || 'Qualcosa è andato storto.'}
          </Text>
        ) : isWaiting ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <AureyMark size={16} thinking decorative />
            <Text style={{ ...theme.typeV2.bodySmall, color: theme.colors.textMuted }}>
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
          hitSlop={4}
          style={{
            alignSelf: 'flex-start',
            height: 40,
            paddingHorizontal: theme.spacing.lg,
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.spacing.sm,
            borderRadius: theme.radius.pill,
            borderWidth: theme.borderWidth.hairline,
            borderColor: theme.colors.border,
            backgroundColor: theme.colors.card,
          }}>
          <RetryIcon color={theme.colors.accent} />
          <Text
            style={{
              ...theme.typeV2.bodySmall,
              fontFamily: theme.fontFamily.semibold,
              color: theme.colors.accent,
            }}>
            Riprova
          </Text>
        </PressableScale>
      ) : null}

      {menuMounted ? (
        <ContextMenuSheet
          visible={menuOpen}
          onClose={() => setMenuOpen(false)}
          title="Messaggio"
          actions={menuActions}
        />
      ) : null}
    </View>
  );
});

/** The artifact's retry glyph; there is no matching name in the shared icon set. */
function RetryIcon({ color }: { color: string }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2}>
      <Path d="M20 12a8 8 0 1 1-2.6-5.9" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M20 4v4.5h-4.5" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
