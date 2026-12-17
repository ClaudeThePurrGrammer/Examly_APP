import { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Rect } from "react-native-svg";

import { AureyMark } from "@/components/ui/aurey-mark";
import { Breathe } from "@/components/ui/breathe";
import { Chip } from "@/components/ui/chip";
import { hapticFor } from "@/components/ui/haptics";
import { Icon } from "@/components/ui/icon";
import { PressableScale } from "@/components/ui/pressable-scale";
import { Text } from "@/components/ui/text";
import { EMPTY } from "@/constants/copy";
import {
  getLastUndoableAction,
  subscribeToAureyActionLog,
  undoAureyAction,
  type AureyActionLogEntry,
} from "@/features/aurey/aurey-action-log";
import { useAureyContext } from "@/features/aurey/aurey-context";
import { useKeyboardOverlap } from "@/hooks/use-keyboard-overlap";
import { AureyMessageBubble } from "@/features/aurey/aurey-message-bubble";
import { messagesForRetry } from "@/features/aurey/aurey-retry";
import { useAureyPresence } from "@/features/aurey/aurey-presence";
import { getRemainingFreeMessagesToday } from "@/features/aurey/aurey-quota";
import {
  buildContextualChips,
  buildGroundingLine,
  buildOpeningPrompts,
  scopeKey,
} from "@/features/aurey/aurey-routing";
import {
  sendMessage,
  type SendMessageHandle,
} from "@/features/aurey/aurey-service";
import { getThread } from "@/features/aurey/aurey-store";
import type {
  AureyMessage,
  AureyScreenContext,
  AureyThread,
  AureyThreadScope,
} from "@/features/aurey/aurey.types";
import {
  QuickLeave,
  QuickReveal,
  quickRevealDelay,
} from "@/features/aurey/quick-reveal";
import { AureyMetrics } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { getAIBackendBaseUrl } from "@/services/ai-config";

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
  /** Extra bottom clearance below the composer (e.g. the fullscreen view's safe-area inset). */
  bottomInset?: number;
  /** Replaces the generic per-screen chips (`buildContextualChips`) — the study session panel passes its own fixed set. */
  quickActions?: string[];
  /** Called before a tapped quick action is sent as a chat message. Returning `true` means it was handled some other way (e.g. opening the mini-quiz) and nothing should be sent. */
  onQuickAction?: (action: string) => boolean;
  /** The "Sta guardando ..." pill. The fullscreen screen draws it inside its own green header instead. */
  showsGrounding?: boolean;
  /** Called when the stored thread can't be read, so the host can show a full-page error with a retry. */
  onLoadError?: () => void;
  /**
   * `sheet` is the quick half-height panel (two suggestions, the cascade, its
   * own keyboard handling); `screen` and the default keep the original layout
   * that `/assistant` and the session panel rely on.
   */
  variant?: "sheet" | "screen";
  /** Bumped by the sheet on every open: replays the cascade without remounting (and losing the draft). */
  entranceKey?: number;
  /** The composer got focus — the sheet uses it to grow to full height. */
  onComposerFocus?: () => void;
  /** The first message of an empty thread is being sent. */
  onFirstSend?: () => void;
};

// Below this much room the empty block shows one suggestion instead of two
// (small phones, large text): two cards would run under the composer.
const TIGHT_BLOCK_HEIGHT = 236;
// The sheet's hand-off numbers, in pt (AUREY-QUICK.md §2.2).
const SIDE = 20;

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
  bottomInset = 0,
  quickActions,
  onQuickAction,
  showsGrounding = true,
  onLoadError,
  variant,
  entranceKey,
  onComposerFocus,
  onFirstSend,
}: AureyChatViewProps) {
  const isSheet = variant === "sheet";
  const theme = useTheme();
  const context = useAureyContext(screenContext);
  const presence = useAureyPresence();
  const listRef = useRef<FlatList<AureyMessage>>(null);
  const handleRef = useRef<SendMessageHandle | null>(null);

  const [thread, setThread] = useState<AureyThread | null>(null);
  const [input, setInput] = useState("");
  const [composerFocused, setComposerFocused] = useState(false);
  const [sending, setSending] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [lastUndoable, setLastUndoable] = useState<AureyActionLogEntry | null>(
    null,
  );
  const [undoing, setUndoing] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloads, setReloads] = useState(0);
  // The empty block is an overlay that fades out on the first send; it is
  // unmounted only when that has finished.
  const [leavingEmpty, setLeavingEmpty] = useState(false);
  const [blockHeight, setBlockHeight] = useState(0);
  const [freshIds, setFreshIds] = useState<ReadonlySet<string>>(new Set());

  // The sheet's own keyboard avoidance: `KeyboardAvoidingView` measures its
  // frame in the parent's coordinates, which a panel moved by `translateY`
  // gets wrong. The content's bottom always sits on the screen's bottom edge
  // (the sheet never shows less than its half height), so the keyboard's
  // height is the padding.
  const keyboard = useSharedValue(0);
  useEffect(() => {
    if (!isSheet) return;
    const ios = Platform.OS === "ios";
    const show = Keyboard.addListener(
      ios ? "keyboardWillShow" : "keyboardDidShow",
      (event) =>
        keyboard.set(
          withTiming(event.endCoordinates.height, {
            duration: ios ? event.duration : 150,
          }),
        ),
    );
    const hide = Keyboard.addListener(
      ios ? "keyboardWillHide" : "keyboardDidHide",
      (event) =>
        keyboard.set(withTiming(0, { duration: ios ? event.duration : 150 })),
    );
    return () => {
      show.remove();
      hide.remove();
      cancelAnimation(keyboard);
    };
  }, [isSheet, keyboard]);
  const paddingStyle = useAnimatedStyle(() => ({
    paddingBottom: Math.max(keyboard.get(), bottomInset),
  }));

  // Full screen: the keyboard's room is measured in window coordinates. The old
  // KeyboardAvoidingView + `keyboardVerticalOffset={headerHeight}` counted the green header
  // twice (its frame is already below it), so the composer floated mid-screen and the
  // message list was squeezed to a sliver behind the chips.
  // Destructured: a worklet closing over the whole object would copy `ref` (a native view) and throw.
  const {
    ref: fullKeyboardRef,
    overlap: fullKeyboardOverlap,
    visible: fullKeyboardVisible,
  } = useKeyboardOverlap();
  const fullKeyboardRoom = useAnimatedStyle(() => ({
    marginBottom: isSheet ? 0 : fullKeyboardOverlap.get(),
  }));

  const backendConfigured = Boolean(getAIBackendBaseUrl());
  // A stable empty-array fallback — `thread?.messages ?? []` would create a
  // new array literal on every render while `thread` is still null, which
  // then destabilizes `retryLast`'s `useCallback` below.
  const messages = thread?.messages ?? EMPTY_MESSAGES;

  const threadKey = scopeKey(scope);

  useEffect(() => {
    let cancelled = false;
    getThread(scope)
      .then((loaded) => {
        if (!cancelled) {
          setLoadFailed(false);
          setThread(loaded);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setLoadFailed(true);
        onLoadError?.();
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threadKey, reloads]);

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
    requestAnimationFrame(() =>
      listRef.current?.scrollToEnd({ animated: true }),
    );
  }, []);

  // The mark breathes wherever it's drawn while a reply is in flight — in
  // this header, and on the bubble if the panel gets closed mid-reply.
  const setBusy = presence?.setBusy;
  useEffect(() => {
    setBusy?.(sending);
    return () => setBusy?.(false);
  }, [sending, setBusy]);

  // `retry` regenerates the answer to the last question instead of asking it again: the failed
  // reply is swapped for a fresh one and no second user bubble is added.
  const send = useCallback(
    (text: string, retry = false) => {
      const trimmed = text.trim();
      if (!trimmed || sending || !thread) return;

      setSending(true);
      if (!retry) setInput("");
      void hapticFor("stateChanged");

      const userId = localId();
      const assistantId = localId();
      const now = new Date().toISOString();
      if (thread.messages.length === 0) {
        setLeavingEmpty(true);
        onFirstSend?.();
      }
      setFreshIds((current) =>
        new Set(current).add(retry ? assistantId : userId).add(assistantId),
      );

      const userMessage: AureyMessage = {
        id: userId,
        role: "user",
        content: trimmed,
        createdAt: now,
        status: "done",
      };
      const draft: AureyMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        createdAt: now,
        status: "streaming",
      };
      setThread((current) =>
        current
          ? {
              ...current,
              messages: retry
                ? [...messagesForRetry(current.messages, userMessage), draft]
                : [...current.messages, userMessage, draft],
            }
          : current,
      );
      scrollToEnd();

      const handle = sendMessage(
        thread,
        trimmed,
        context,
        (_token, assembled) => {
          setThread((current) =>
            current
              ? {
                  ...current,
                  messages: current.messages.map((message) =>
                    message.id === assistantId
                      ? { ...message, content: assembled }
                      : message,
                  ),
                }
              : current,
          );
          scrollToEnd();
        },
        { retry },
      );
      handleRef.current = handle;

      handle.done
        .then(({ thread: finalThread }) => {
          setThread(finalThread);
          getRemainingFreeMessagesToday()
            .then(setRemaining)
            .catch(() => undefined);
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
    [sending, thread, context, scrollToEnd, onFirstSend],
  );

  const stopGenerating = () => handleRef.current?.cancel();

  // Stable reference: passed as `onRetry` to `AureyMessageBubble` (memoized)
  // for whichever message is currently in error status — an unstable
  // function here would defeat that memoization for every error bubble.
  const retryLast = useCallback(() => {
    const lastUserMessage = [...messages]
      .reverse()
      .find((message) => message.role === "user");
    if (lastUserMessage) send(lastUserMessage.content, true);
  }, [messages, send]);
  // Only the failed turn at the tail can be retried; an older error would regenerate the wrong answer.
  const lastMessageId = messages[messages.length - 1]?.id;

  const chips = quickActions ?? buildContextualChips(context);
  const tight = blockHeight > 0 && blockHeight < TIGHT_BLOCK_HEIGHT;
  const openingPrompts = buildOpeningPrompts(context).slice(
    0,
    isSheet ? (tight ? 1 : 2) : 3,
  );
  const groundingLine = buildGroundingLine(context);
  const canSend = sending || input.trim().length > 0;

  const handleQuickAction = (action: string) => {
    if (onQuickAction?.(action)) return;
    send(action);
  };

  const reveal = (index: number) => ({
    delay: quickRevealDelay(index),
    replayKey: entranceKey,
  });

  const groundingPill =
    groundingLine && showsGrounding ? (
      // Says out loud which exam or topic the answers are standing on.
      // Aurey writes "il tuo esame" in her replies; without this the
      // student has no way to tell *which* one she has in hand, and a
      // confident answer about the wrong exam looks exactly like a
      // confident answer about the right one.
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: theme.spacing.sm,
          minHeight: isSheet ? 32 : undefined,
          marginHorizontal: isSheet ? 0 : theme.spacing.lg,
          marginBottom: isSheet ? 0 : theme.spacing.sm,
          paddingVertical: isSheet ? 0 : theme.spacing.sm,
          paddingHorizontal: isSheet ? 14 : theme.spacing.md,
          borderRadius: theme.radius.pill,
          backgroundColor: theme.colors.accentMuted,
        }}
      >
        <View
          style={{
            width: 7,
            height: 7,
            borderRadius: theme.radius.pill,
            backgroundColor: theme.colors.accent,
          }}
        />
        {isSheet ? (
          <Text
            tone="accent"
            numberOfLines={1}
            style={[theme.typeV2.eyebrow, { flexShrink: 1 }]}
          >
            Sta guardando {groundingLine}
          </Text>
        ) : (
          <Text
            variant="caption"
            tone="accent"
            numberOfLines={1}
            style={{ flex: 1 }}
          >
            Sta guardando {groundingLine}
          </Text>
        )}
      </View>
    ) : null;

  const demoNote = !backendConfigured ? (
    <View
      style={{
        marginHorizontal: isSheet ? SIDE : theme.spacing.lg,
        marginTop: isSheet ? theme.spacing.sm : 0,
        marginBottom: theme.spacing.sm,
        paddingVertical: theme.spacing.sm,
        paddingHorizontal: theme.spacing.md,
        borderRadius: theme.radius.sm,
        backgroundColor: theme.colors.muted,
      }}
    >
      <Text variant="caption" tone="muted">
        Modalità demo: backend non collegato.
      </Text>
    </View>
  ) : null;

  // One opening row for the sheet and the fullscreen view: both boards draw the
  // same card (20 radius, 40 pt icon disc, title over a one-line reason).
  const promptRow = (
    prompt: ReturnType<typeof buildOpeningPrompts>[number],
  ) => (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${prompt.title}. ${prompt.hint}`}
      onPress={() => send(prompt.message)}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        // Board: 14/16 padding around the 40 disc, which lands the row at ~70.
        minHeight: 64,
        paddingVertical: 14,
        paddingHorizontal: theme.spacing.lg,
        borderRadius: theme.radius.card,
        borderWidth: theme.borderWidth.hairline,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.card,
        boxShadow: theme.elevation.card,
      }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: theme.radius.pill,
          backgroundColor: theme.colors.accentMuted,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon
          name={prompt.icon}
          size={18}
          strokeWidth={1.9}
          color={theme.colors.accent}
        />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[theme.typeV2.button, { letterSpacing: -0.16 }]}>
          {prompt.title}
        </Text>
        <Text
          style={[theme.typeScale.footnote, { color: theme.colors.textSubtle }]}
        >
          {prompt.hint}
        </Text>
      </View>
    </PressableScale>
  );

  // Classic empty state, kept as is for the fullscreen screen and the session
  // panel: not a centered mark and a sentence in an empty page — an assistant
  // that can act should open by showing what it already knows and what it can
  // do with it. Each row is built from this student's own numbers
  // (`buildOpeningPrompts`), so none can be offered when the data doesn't
  // justify it.
  const classicEmpty = (
    <View style={{ flex: 1, gap: 18 }}>
      <View style={{ gap: 6, paddingTop: 6 }}>
        <Text style={theme.typeV2.sceneTitle}>Cosa ti serve adesso?</Text>
        <Text tone="muted" style={theme.typeV2.body}>
          {EMPTY.aureyChat}
        </Text>
      </View>

      {/* Only where the view owns the screen. The study-session panel
          is a few hundred points tall and passes its own
          `quickActions`; three cards there overflowed it and drew
          under the composer. */}
      <View style={{ gap: 10, display: quickActions ? "none" : "flex" }}>
        {openingPrompts.map((prompt) => (
          <View key={prompt.title}>{promptRow(prompt)}</View>
        ))}
      </View>
    </View>
  );

  // The sheet's empty block: an overlay above the list (not the list's empty
  // component), so that when the first message is sent it can fade out while
  // the conversation is already in place underneath — no layout jump.
  const sheetEmpty = (
    <QuickLeave
      leaving={leavingEmpty}
      onLeft={() => setLeavingEmpty(false)}
      style={StyleSheet.absoluteFill}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: SIDE,
          paddingTop: 18,
          paddingBottom: theme.spacing.lg,
        }}
      >
        <QuickReveal {...reveal(2)}>
          <Text style={[theme.typeV2.cardTitle, { lineHeight: 28 }]}>
            Cosa ti serve adesso?
          </Text>
        </QuickReveal>
        {openingPrompts.map((prompt, index) => (
          <QuickReveal
            key={prompt.title}
            {...reveal(3 + index)}
            style={{ marginTop: index === 0 ? 14 : 10 }}
          >
            {promptRow(prompt)}
          </QuickReveal>
        ))}
      </ScrollView>
    </QuickLeave>
  );

  // Thread not read yet: the same shapes as the block above, grey.
  const skeletonBar = { backgroundColor: theme.colors.grouped };
  const sheetSkeleton = (
    <View
      style={{ paddingHorizontal: SIDE, paddingTop: 18, gap: 10 }}
      accessibilityLabel="Caricamento"
    >
      <Breathe
        min={0.5}
        style={[
          skeletonBar,
          { width: "60%", height: 24, borderRadius: theme.radius.sm },
        ]}
      />
      <Breathe
        min={0.5}
        style={[skeletonBar, { height: 64, borderRadius: theme.radius.card }]}
      />
      <Breathe
        min={0.5}
        style={[skeletonBar, { height: 64, borderRadius: theme.radius.card }]}
      />
    </View>
  );

  const sheetLoadError = (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: theme.spacing.md,
        padding: SIDE,
      }}
    >
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: theme.radius.pill,
          backgroundColor: theme.colors.muted,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name="close" size={22} color={theme.colors.textMuted} />
      </View>
      <Text style={theme.typeV2.cardTitle}>Qualcosa non ha funzionato</Text>
      <Text tone="muted" style={[theme.typeV2.body, { textAlign: "center" }]}>
        Riprova: i tuoi dati restano al sicuro su questo dispositivo.
      </Text>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel="Riprova"
        onPress={() => {
          setLoadFailed(false);
          setReloads((count) => count + 1);
        }}
        style={{
          minHeight: 44,
          paddingHorizontal: theme.spacing.xl,
          borderRadius: theme.radius.pill,
          backgroundColor: theme.colors.accentFill,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text
          style={[theme.typeV2.button, { color: theme.colors.onAccentFill }]}
        >
          Riprova
        </Text>
      </PressableScale>
    </View>
  );

  const showSheetEmpty =
    isSheet && thread !== null && (messages.length === 0 || leavingEmpty);

  const composerReady = !sending && input.trim().length > 0;
  const composer = (
    <View
      style={{
        flexDirection: "row",
        alignItems: "flex-end",
        gap: theme.spacing.sm,
        // Both boards draw the capsule 6/6/6/18 and at least 54 tall.
        paddingLeft: 18,
        paddingRight: 6,
        paddingVertical: 6,
        minHeight: AureyMetrics.composerMin,
        borderRadius: theme.radius.pill,
        backgroundColor: composerFocused
          ? theme.colors.card
          : theme.colors.muted,
        borderWidth: theme.borderWidth.thick,
        borderColor: composerFocused ? theme.colors.accent : "transparent",
        // With the keyboard up the home-indicator inset sits under the keyboard: adding it
        // would leave a gap between the capsule and the keys.
        marginBottom: isSheet
          ? theme.spacing.md
          : (fullKeyboardVisible ? 0 : bottomInset) + theme.spacing.md,
      }}
    >
      <TextInput
        placeholder="Scrivi ad Aurey…"
        placeholderTextColor={theme.colors.textSubtle}
        selectionColor={theme.colors.accent}
        value={input}
        onChangeText={setInput}
        onFocus={() => {
          setComposerFocused(true);
          onComposerFocus?.();
        }}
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
          minHeight: isSheet ? AureyMetrics.sendButton : 38,
          maxHeight: 120,
          paddingTop: isSheet ? 10 : theme.spacing.sm,
          paddingBottom: isSheet ? 10 : theme.spacing.sm,
        }}
      />
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={sending ? "Ferma" : "Invia"}
        disabled={!canSend}
        hitSlop={1}
        onPress={sending ? stopGenerating : () => send(input)}
        style={{
          width: AureyMetrics.sendButton,
          height: AureyMetrics.sendButton,
          borderRadius: theme.radius.pill,
          alignItems: "center",
          justifyContent: "center",
          // At rest it's the accent wash, not a grey: on the muted
          // capsule a grey button was the same tone as its background
          // and read as an empty circle. Washed accent stays visibly a
          // send button while being visibly inert. While replying the
          // sheet's stop button is neutral, never alarm-red.
          // On the fullscreen view it is warm (AureyErrore's family), not danger red.
          backgroundColor: sending
            ? isSheet
              ? theme.colors.text
              : theme.colors.warm
            : composerReady
              ? isSheet
                ? theme.colors.accentFill
                : theme.colors.accent
              : theme.colors.accentMuted,
        }}
      >
        {(() => {
          const glyphColor = sending
            ? isSheet
              ? theme.colors.background
              : theme.colors.onWarm
            : composerReady
              ? isSheet
                ? theme.colors.onAccentFill
                : theme.colors.onAccent
              : theme.colors.accent;
          // The board's stop is a filled 16 pt rounded square, which the stroked icon set cannot draw.
          return sending ? (
            <Svg width={16} height={16} viewBox="0 0 24 24">
              <Rect
                x={6}
                y={6}
                width={12}
                height={12}
                rx={3}
                fill={glyphColor}
              />
            </Svg>
          ) : (
            <Icon
              name="arrow-up"
              size={18}
              strokeWidth={2.2}
              color={glyphColor}
            />
          );
        })()}
      </PressableScale>
    </View>
  );

  const undoRow = lastUndoable ? (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderRadius: 14,
        backgroundColor: theme.colors.muted,
      }}
    >
      <Text
        style={{
          ...theme.typeV2.footnote,
          color: theme.colors.textMuted,
          flex: 1,
        }}
      >
        {lastUndoable.summary}
      </Text>
      <PressableScale
        onPress={handleUndo}
        disabled={undoing}
        accessibilityRole="button"
        accessibilityLabel="Annulla"
        hitSlop={12}
        style={{ opacity: undoing ? 0.5 : 1 }}
      >
        <Text
          style={{
            ...theme.typeV2.footnote,
            fontFamily: theme.fontFamily.semibold,
            color: theme.colors.accent,
          }}
        >
          Annulla
        </Text>
      </PressableScale>
    </View>
  ) : null;

  // While the thread is empty the prompt cards already offer the same things,
  // with the numbers behind them — a chip row saying it again is just a
  // second menu. The session panel passes its own fixed `quickActions`, which
  // stay visible throughout.
  const chipBleed = isSheet ? SIDE : theme.spacing.lg;
  const chipRow =
    chips.length > 0 && (quickActions !== undefined || messages.length > 0) ? (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        // Runs edge to edge like the board: the row's own side padding is cancelled, then restored inside.
        style={{ marginHorizontal: -chipBleed }}
        contentContainerStyle={{
          gap: theme.spacing.sm,
          paddingHorizontal: chipBleed,
        }}
      >
        {chips.map((chip) => (
          <Chip
            key={chip}
            variant="outlined"
            label={chip}
            selected={false}
            onPress={() => handleQuickAction(chip)}
          />
        ))}
      </ScrollView>
    ) : null;

  // In the sheet the quota is noise until it is nearly gone.
  const quota =
    remaining !== null && (!isSheet || remaining <= 5) ? (
      <Text
        style={{
          ...theme.typeV2.meta,
          color: theme.colors.textSubtle,
          paddingHorizontal: 4,
        }}
      >
        {remaining} {remaining === 1 ? "messaggio rimasto" : "messaggi rimasti"}{" "}
        oggi (piano Free)
      </Text>
    ) : null;

  const header = showsHeader ? (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: theme.spacing.sm,
        paddingHorizontal: theme.spacing.lg,
        paddingBottom: theme.spacing.sm,
      }}
    >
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
          style={{ padding: theme.spacing.xs }}
        >
          <Icon name="expand" size={18} color={theme.colors.textSubtle} />
        </PressableScale>
      ) : null}
    </View>
  ) : null;

  const list = (
    <FlatList
      ref={listRef}
      data={messages}
      keyExtractor={(message) => message.id}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        // Board message column: 20 / 20 / 12 padding, 12 between bubbles.
        paddingTop: 20,
        paddingHorizontal: 20,
        paddingBottom: 12,
        gap: 12,
        flexGrow: 1,
      }}
      renderItem={({ item }) => {
        const bubble = (
          <AureyMessageBubble
            message={item}
            onRetry={
              item.status === "error" && item.id === lastMessageId
                ? retryLast
                : undefined
            }
          />
        );
        // Only the messages this send just added slide in; rows the list
        // remounts while scrolling stay still.
        return isSheet && freshIds.has(item.id) ? (
          <QuickReveal delay={item.role === "user" ? 60 : 140}>
            {bubble}
          </QuickReveal>
        ) : (
          bubble
        );
      }}
      ListEmptyComponent={isSheet ? null : classicEmpty}
    />
  );

  if (isSheet) {
    return (
      <Animated.View style={[{ flex: 1 }, paddingStyle]}>
        {header}
        {groundingPill ? (
          <QuickReveal
            {...reveal(1)}
            style={{
              alignSelf: "flex-start",
              marginHorizontal: SIDE,
              marginTop: 10,
            }}
          >
            {groundingPill}
          </QuickReveal>
        ) : null}
        {demoNote}

        {loadFailed ? (
          sheetLoadError
        ) : (
          <View
            style={{ flex: 1 }}
            onLayout={(event) =>
              setBlockHeight(event.nativeEvent.layout.height)
            }
          >
            {list}
            {thread === null ? sheetSkeleton : null}
            {showSheetEmpty ? sheetEmpty : null}
          </View>
        )}

        <View style={{ paddingHorizontal: SIDE, gap: theme.spacing.sm }}>
          {undoRow}
          {chipRow}
          {quota}
          <QuickReveal {...reveal(5)}>{composer}</QuickReveal>
        </View>
      </Animated.View>
    );
  }

  return (
    <View ref={fullKeyboardRef} style={{ flex: 1 }}>
      <Animated.View style={[{ flex: 1 }, fullKeyboardRoom]}>
        {header}
        {groundingPill}
        {demoNote}
        {list}
        <View
          style={{ paddingHorizontal: theme.spacing.lg, gap: theme.spacing.sm }}
        >
          {undoRow}
          {chipRow}
          {quota}

          {/* One capsule, field and button inside it — not a boxed input with
            a square button parked next to it. `TextField` isn't used here on
            purpose: the composer has no label, no hint and no error, and it
            needs the send control to sit *within* its own shape. */}
          {composer}
        </View>
      </Animated.View>
    </View>
  );
}
