import { useState } from "react";
import { View, useWindowDimensions } from "react-native";
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  withTiming,
} from "react-native-reanimated";

import { AureyMark } from "@/components/ui/aurey-mark";
import { Icon } from "@/components/ui/icon";
import { PressableScale } from "@/components/ui/pressable-scale";
import { Text } from "@/components/ui/text";
import { useReducedMotion } from "@/components/ui/use-reduced-motion";
import { AureyChatView } from "@/features/aurey/aurey-chat-view";
import {
  QUIZ_QUICK_ACTION,
  buildSessionQuickActions,
} from "@/features/aurey/aurey-session";
import { AureySessionQuiz } from "@/features/aurey/aurey-session-quiz";
import type {
  AureyScreenContext,
  AureyThreadScope,
} from "@/features/aurey/aurey.types";
import { useTheme } from "@/hooks/use-theme";
import type { MasteryLevel, Topic } from "@/types";

export type AureySessionPanelProps = {
  open: boolean;
  onToggle: () => void;
  scope: AureyThreadScope;
  screenContext: AureyScreenContext;
  topic: Topic | null;
  onMasteryUpdated?: (mastery: MasteryLevel) => void;
  bottomInset?: number;
};

const OPEN_RATIO = 0.5;
const TAB_HEIGHT = 52;

/**
 * Aurey's "linguetta" during a study session — a docked tab at the bottom
 * of the focus screen that grows to a half-screen panel, not a modal sheet:
 * the session underneath stays mounted and its timer keeps running (item 1
 * — pausing it is an opt-in setting the session screen itself controls,
 * this component only renders open/closed).
 */
export function AureySessionPanel({
  open,
  onToggle,
  scope,
  screenContext,
  topic,
  onMasteryUpdated,
  bottomInset = 0,
}: AureySessionPanelProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const { height: windowHeight } = useWindowDimensions();
  const [showQuiz, setShowQuiz] = useState(false);
  const [everOpened, setEverOpened] = useState(false);

  // Closed, the panel takes no room: it opens from the round button under the timer.
  const collapsedHeight = 0;
  const openHeight = windowHeight * OPEN_RATIO;
  // Derived, not written from an effect: when `open` (or the sizes) change, the worklet is
  // rebuilt and the timing continues from the current height. Riduci movimento: the panel
  // still opens, it just doesn't grow.
  const targetHeight = open ? openHeight : collapsedHeight;
  const duration = reducedMotion ? 0 : theme.motion.duration.base;
  const height = useDerivedValue(() => withTiming(targetHeight, { duration }));

  // State that follows `open` is adjusted while rendering (React's "derive state from props"
  // pattern) instead of in an effect: the chat stays mounted once it has been opened, and
  // closing the panel always drops the quiz so reopening starts from the chat.
  if (open && !everOpened) setEverOpened(true);
  if (!open && showQuiz) setShowQuiz(false);

  const animatedStyle = useAnimatedStyle(() => ({ height: height.value }));

  const quickActions = buildSessionQuickActions(topic?.title ?? null);

  return (
    <Animated.View
      style={[
        {
          borderTopLeftRadius: theme.radius.sheet,
          borderTopRightRadius: theme.radius.sheet,
          overflow: "hidden",
        },
        animatedStyle,
      ]}
    >
      <View
        // The board draws the whole panel as an opaque light sheet (not glass) so the
        // chat text never sits on the green scene: ink/muted on `card` keeps >= 4.5:1
        // in both light and night palettes, which the old glass fill could not guarantee.
        style={{
          flex: 1,
          backgroundColor: theme.colors.card,
          borderTopLeftRadius: theme.radius.sheet,
          borderTopRightRadius: theme.radius.sheet,
        }}
      >
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={open ? "Chiudi Aurey" : "Apri Aurey"}
          accessibilityState={{ expanded: open }}
          onPress={onToggle}
          style={{
            // Fixed row height: the safe-area inset below it is blank panel, not row padding
            // (padding inside this fixed height squeezed the title and clipped "Aurey").
            height: TAB_HEIGHT,
            flexDirection: "row",
            alignItems: "center",
            gap: theme.spacing.md,
            paddingHorizontal: theme.spacing.lg,
          }}
        >
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: theme.radius.dateBox,
              backgroundColor: theme.colors.accentMuted,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <AureyMark size={20} color={theme.colors.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="bodyMedium">Aurey</Text>
            <Text style={theme.typeV2.meta} tone="subtle">
              Il timer va avanti
            </Text>
          </View>
          <View style={{ transform: [{ rotate: open ? "90deg" : "-90deg" }] }}>
            <Icon
              name="chevron-right"
              size={16}
              color={theme.colors.textSubtle}
            />
          </View>
        </PressableScale>

        {everOpened ? (
          <View
            // Collapsed, the panel keeps a safe-area-tall strip under the tab row. The chat
            // stays mounted (thread + scroll survive), but it must not draw into that strip:
            // its "Sta guardando…" pill used to peek out, clipped, below "Il timer va avanti".
            // `display: 'none'` hides it without unmounting; hidden content also drops out of
            // the accessibility tree, so VoiceOver no longer reaches a closed chat.
            pointerEvents={open ? "auto" : "none"}
            style={{
              display: open ? "flex" : "none",
              flex: 1,
              backgroundColor: theme.colors.card,
              borderTopWidth: theme.borderWidth.hairline,
              borderTopColor: theme.colors.border,
            }}
          >
            {showQuiz && topic ? (
              <AureySessionQuiz
                topic={topic}
                questionCount={3}
                onClose={() => setShowQuiz(false)}
                onMasteryUpdated={onMasteryUpdated}
              />
            ) : (
              <AureyChatView
                scope={scope}
                screenContext={screenContext}
                // The panel's own row already says "Aurey" right above this;
                // the chat view's header repeated it a second time.
                showsHeader={false}
                bottomInset={bottomInset}
                quickActions={quickActions}
                onQuickAction={(action) => {
                  if (action === QUIZ_QUICK_ACTION && topic) {
                    setShowQuiz(true);
                    return true;
                  }
                  return false;
                }}
              />
            )}
          </View>
        ) : null}
      </View>
    </Animated.View>
  );
}
