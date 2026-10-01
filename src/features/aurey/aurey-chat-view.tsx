import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';

import { AureyMark } from '@/components/ui/aurey-mark';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { hapticFor } from '@/components/ui/haptics';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { EMPTY } from '@/constants/copy';
import {
  getLastUndoableAction,
  subscribeToAureyActionLog,
  undoAureyAction,
  type AureyActionLogEntry,
} from '@/features/aurey/aurey-action-log';
import { useAureyContext } from '@/features/aurey/aurey-context';
import { AureyMessageBubble } from '@/features/aurey/aurey-message-bubble';
import { useAureyPresence } from '@/features/aurey/aurey-presence';
import { getRemainingFreeMessagesToday } from '@/features/aurey/aurey-quota';
import { buildContextualChips, buildGroundingLine, buildOpeningPrompts } from '@/features/aurey/aurey-routing';
import { sendMessage, type SendMessageHandle } from '@/features/aurey/aurey-service';
import { getThread } from '@/features/aurey/aurey-store';
import type { AureyMessage, AureyScreenContext, AureyThread, AureyThreadScope } from '@/features/aurey/aurey.types';
import { useTheme } from '@/hooks/use-theme';
import { getAIBackendBaseUrl } from '@/services/ai-config';

export type AureyChatViewProps = {
  scope: AureyThreadScope;
  screenContext: AureyScreenContext;
  /** Shown as a header action — only passed by the sheet, which can grow to fullscreen instead of embedding it. */
  onExpand?: () => void;
  /**
   * The in-body "Aurey" row with her mark. On by default because the sheet
   * and the session panel have no navigation bar of their own; the
   * fullscreen screen turns it off, since its navbar already says Aurey.
   */
  showsHeader?: boolean;
  keyboardVerticalOffset?: number;
  /** Extra bottom clearance below the composer (e.g. the fullscreen view's safe-area inset). */
  bottomInset?: number;
  /** Replaces the generic per-screen chips (`buildContextualChips`) — the study session panel passes its own fixed set. */
  quickActions?: string[];
  /** Called before a tapped quick action is sent as a chat message. Returning `true` means it was handled some other way (e.g. opening the mini-quiz) and nothing should be sent. */
  onQuickAction?: (action: string) => boolean;
};

let idCounter = 0;
function localId(): string {
  return `local-${Date.now().toString(36)}-${idCounter++}`;
}

const EMPTY_MESSAGES: AureyMessage[] = [];

/**
 * The one chat UI Aurey has — embedded half/full in `AureySheet` and, at
 * full screen, in `/assistant` (item 4: same thread, same component, not a
 * separate chat). Everything about *where* Aurey was opened from comes in
 * as props; this component only knows how to have a conversation.
 */
export function AureyChatView({
  scope,
  screenContext,
  onExpand,
  showsHeader = true,
  keyboardVerticalOffset = 0,
  bottomInset = 0,
  quickActions,
  onQuickAction,
}: AureyChatViewProps) {
  const theme = useTheme();
  const context = useAureyContext(screenContext);
  const presence = useAureyPresence();
  const listRef = useRef<FlatList<AureyMessage>>(null);
  const handleRef = useRef<SendMessageHandle | null>(null);

  const [thread, setThread] = useState<AureyThread | null>(null);
  const [input, setInput] = useState('');
  const [composerFocused, setComposerFocused] = useState(false);
  const [sending, setSending] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [lastUndoable, setLastUndoable] = useState<AureyActionLogEntry | null>(null);
  const [undoing, setUndoing] = useState(false);

  const backendConfigured = Boolean(getAIBackendBaseUrl());
  // A stable empty-array fallback — `thread?.messages ?? []` would create a
  // new array literal on every render while `thread` is still null, which
  // then destabilizes `retryLast`'s `useCallback` below.
  const messages = thread?.messages ?? EMPTY_MESSAGES;

  const scopeKey = scope === 'global' ? 'global' : 'examId' in scope ? scope.examId : scope.sessionId;

  useEffect(() => {
    let cancelled = false;
    getThread(scope).then((loaded) => {
      if (!cancelled) setThread(loaded);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeKey]);

  useEffect(() => {
    getRemainingFreeMessagesToday().then(setRemaining);
  }, []);

  useEffect(() => {
    const refresh = () => void getLastUndoableAction().then(setLastUndoable);
    refresh();
    return subscribeToAureyActionLog(refresh);
  }, []);

  const handleUndo = async () => {
    if (!lastUndoable || undoing) return;
    setUndoing(true);
    try {
      await undoAureyAction(lastUndoable.id);
    } finally {
      setUndoing(false);
    }
  };

  const scrollToEnd = useCallback(() => {
    requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
  }, []);

  // The mark breathes wherever it's drawn while a reply is in flight — in
  // this header, and on the bubble if the panel gets closed mid-reply.
  const setBusy = presence?.setBusy;
  useEffect(() => {
    setBusy?.(sending);
    return () => setBusy?.(false);
  }, [sending, setBusy]);

  const send = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || sending || !thread) return;

      setSending(true);
      setInput('');
      void hapticFor('stateChanged');

      const userId = localId();
      const assistantId = localId();
      const now = new Date().toISOString();

      setThread((current) =>
        current
          ? {
              ...current,
              messages: [
                ...current.messages,
                { id: userId, role: 'user', content: trimmed, createdAt: now, status: 'done' },
                { id: assistantId, role: 'assistant', content: '', createdAt: now, status: 'streaming' },
              ],
            }
          : current,
      );
      scrollToEnd();

      const handle = sendMessage(thread, trimmed, context, (_token, assembled) => {
        setThread((current) =>
          current
            ? {
                ...current,
                messages: current.messages.map((message) =>
                  message.id === assistantId ? { ...message, content: assembled } : message,
                ),
              }
            : current,
        );
        scrollToEnd();
      });
      handleRef.current = handle;

      handle.done
        .then(({ thread: finalThread }) => {
          setThread(finalThread);
          void hapticFor('stateChanged');
          getRemainingFreeMessagesToday().then(setRemaining).catch(() => undefined);
        })
        // Without this, a failure before the reply was even recorded (an
        // unwritable storage, say) left `sending` true forever: the
        // composer stayed locked on "sta scrivendo…" and the only way out
        // was to close the app.
        .catch(() => undefined)
        .finally(() => {
          setSending(false);
          handleRef.current = null;
          scrollToEnd();
        });
    },
    [sending, thread, context, scrollToEnd],
  );

  const stopGenerating = () => handleRef.current?.cancel();

  // Stable reference: passed as `onRetry` to `AureyMessageBubble` (memoized)
  // for whichever message is currently in error status — an unstable
  // function here would defeat that memoization for every error bubble.
  const retryLast = useCallback(() => {
    const lastUserMessage = [...messages].reverse().find((message) => message.role === 'user');
    if (lastUserMessage) send(lastUserMessage.content);
  }, [messages, send]);

  const chips = quickActions ?? buildContextualChips(context);
  const openingPrompts = buildOpeningPrompts(context);
  const groundingLine = buildGroundingLine(context);
  const canSend = sending || input.trim().length > 0;

  const handleQuickAction = (action: string) => {
    if (onQuickAction?.(action)) return;
    send(action);
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={keyboardVerticalOffset}>
      {showsHeader ? (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.sm,
          paddingHorizontal: theme.spacing.lg,
          paddingBottom: theme.spacing.sm,
        }}>
        <AureyMark size={22} thinking={sending} />
        <Text variant="bodyMedium" style={{ flex: 1 }}>
          Aurey
        </Text>
        {onExpand ? (
          <PressableScale
            onPress={onExpand}
            accessibilityRole="button"
            accessibilityLabel="Apri a schermo intero"
            hitSlop={10}
            style={{ padding: theme.spacing.xs }}>
            <Icon name="expand" size={18} color={theme.colors.textSubtle} />
          </PressableScale>
        ) : null}
      </View>
      ) : null}

      {groundingLine ? (
        // Says out loud which exam or topic the answers are standing on.
        // Aurey writes "il tuo esame" in her replies; without this the
        // student has no way to tell *which* one she has in hand, and a
        // confident answer about the wrong exam looks exactly like a
        // confident answer about the right one.
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.spacing.sm,
            marginHorizontal: theme.spacing.lg,
            marginBottom: theme.spacing.sm,
            paddingVertical: theme.spacing.sm,
            paddingHorizontal: theme.spacing.md,
            borderRadius: theme.radius.pill,
            backgroundColor: theme.colors.accentMuted,
          }}>
          <View
            style={{
              width: 7,
              height: 7,
              borderRadius: theme.radius.pill,
              backgroundColor: theme.colors.accent,
            }}
          />
          <Text variant="caption" tone="accent" numberOfLines={1} style={{ flex: 1 }}>
            Sta guardando {groundingLine}
          </Text>
        </View>
      ) : null}

      {!backendConfigured ? (
        <View
          style={{
            marginHorizontal: theme.spacing.lg,
            marginBottom: theme.spacing.sm,
            paddingVertical: theme.spacing.sm,
            paddingHorizontal: theme.spacing.md,
            borderRadius: theme.radius.sm,
            backgroundColor: theme.colors.muted,
          }}>
          <Text variant="caption" tone="muted">
            Modalità demo: backend non collegato.
          </Text>
        </View>
      ) : null}

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(message) => message.id}
        contentContainerStyle={{
          padding: theme.spacing.lg,
          gap: theme.spacing.md,
          flexGrow: 1,
        }}
        renderItem={({ item }) => (
          <AureyMessageBubble message={item} onRetry={item.status === 'error' ? retryLast : undefined} />
        )}
        ListEmptyComponent={
          // Not a centered mark and a sentence in an empty page: an assistant
          // that can act should open by showing what it already knows and
          // what it can do with it. Each row below is built from this
          // student's own numbers (`buildOpeningPrompts`), so none of them
          // can be offered when the data doesn't justify it.
          <View style={{ flex: 1, gap: theme.spacing.lg }}>
            <View style={{ gap: theme.spacing.xs, paddingTop: theme.spacing.sm }}>
              <Text variant="body" style={theme.typeScale.title2}>
                Cosa ti serve adesso?
              </Text>
              <Text variant="caption" tone="muted">
                {EMPTY.aureyChat}
              </Text>
            </View>


            {/* Only where the view owns the screen. The study-session panel
                is a few hundred points tall and passes its own
                `quickActions`; three cards there overflowed it and drew
                under the composer. */}
            <View style={{ gap: theme.spacing.sm, display: quickActions ? 'none' : 'flex' }}>
              {openingPrompts.map((prompt) => (
                <Card
                  key={prompt.title}
                  onPress={() => send(prompt.message)}
                  haptic="selection"
                  style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: theme.radius.pill,
                      backgroundColor: theme.colors.accentMuted,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <Icon name={prompt.icon} size={18} color={theme.colors.accent} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="bodyMedium">{prompt.title}</Text>
                    <Text variant="caption" tone="subtle">
                      {prompt.hint}
                    </Text>
                  </View>
                </Card>
              ))}
            </View>
          </View>
        }
      />

      <View style={{ paddingHorizontal: theme.spacing.lg, gap: theme.spacing.sm }}>
        {lastUndoable ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: theme.spacing.sm,
              paddingVertical: theme.spacing.sm,
              paddingHorizontal: theme.spacing.md,
              borderRadius: theme.radius.sm,
              backgroundColor: theme.colors.muted,
            }}>
            <Text variant="caption" tone="muted" style={{ flex: 1 }}>
              {lastUndoable.summary}
            </Text>
            <PressableScale
              onPress={handleUndo}
              disabled={undoing}
              accessibilityRole="button"
              accessibilityLabel="Annulla"
              hitSlop={12}
              style={{ opacity: undoing ? 0.5 : 1 }}>
              <Text variant="caption" tone="accent">
                Annulla
              </Text>
            </PressableScale>
          </View>
        ) : null}

        {/* While the thread is empty the prompt cards above already offer
            the same three things, with the numbers behind them — a chip row
            saying it again is just a second menu. The session panel passes
            its own fixed `quickActions`, which stay visible throughout. */}
        {chips.length > 0 && (quickActions !== undefined || messages.length > 0) ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: theme.spacing.sm }}>
            {chips.map((chip) => (
              <Chip key={chip} label={chip} selected={false} onPress={() => handleQuickAction(chip)} />
            ))}
          </ScrollView>
        ) : null}

        {remaining !== null ? (
          <Text variant="caption" tone="subtle">
            {remaining} {remaining === 1 ? 'messaggio rimasto' : 'messaggi rimasti'} oggi (piano Free)
          </Text>
        ) : null}

        {/* One capsule, field and button inside it — not a boxed input with
            a square button parked next to it. `TextField` isn't used here on
            purpose: the composer has no label, no hint and no error, and it
            needs the send control to sit *within* its own shape. */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-end',
            gap: theme.spacing.sm,
            paddingLeft: theme.spacing.lg,
            paddingRight: theme.spacing.xs,
            paddingVertical: theme.spacing.xs,
            borderRadius: theme.radius.pill,
            backgroundColor: composerFocused ? theme.colors.card : theme.colors.muted,
            borderWidth: theme.borderWidth.thick,
            borderColor: composerFocused ? theme.colors.accent : 'transparent',
            marginBottom: bottomInset + theme.spacing.md,
          }}>
          <TextInput
            placeholder="Scrivi ad Aurey…"
            placeholderTextColor={theme.colors.textSubtle}
            selectionColor={theme.colors.accent}
            value={input}
            onChangeText={setInput}
            onFocus={() => setComposerFocused(true)}
            onBlur={() => setComposerFocused(false)}
            onSubmitEditing={() => send(input)}
            returnKeyType="send"
            multiline
            editable={!sending}
            style={{
              ...theme.typography.body,
              flex: 1,
              color: theme.colors.text,
              // Keeps the capsule at one line's height until the text needs
              // more, and stops it growing past a third of the screen.
              minHeight: 38,
              maxHeight: 120,
              paddingTop: theme.spacing.sm,
              paddingBottom: theme.spacing.sm,
            }}
          />
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={sending ? 'Ferma' : 'Invia'}
            disabled={!canSend}
            onPress={sending ? stopGenerating : () => send(input)}
            style={{
              width: 42,
              height: 42,
              borderRadius: theme.radius.pill,
              alignItems: 'center',
              justifyContent: 'center',
              // At rest it's the accent wash, not a grey: on the muted
              // capsule a grey button was the same tone as its background
              // and read as an empty circle. Washed accent stays visibly a
              // send button while being visibly inert.
              backgroundColor: sending
                ? theme.colors.danger
                : input.trim().length === 0
                  ? theme.colors.accentMuted
                  : theme.colors.accent,
            }}>
            <Icon
              name={sending ? 'stop' : 'send'}
              size={18}
              color={sending || input.trim().length > 0 ? theme.colors.onAccent : theme.colors.accent}
            />
          </PressableScale>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
