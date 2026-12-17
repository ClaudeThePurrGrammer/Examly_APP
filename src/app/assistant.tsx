import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AureyMark } from "@/components/ui/aurey-mark";
import { Breathe } from "@/components/ui/breathe";
import { HeroHeader } from "@/components/ui/hero";
import { IconButton } from "@/components/ui/icon-button";
import { PressableScale } from "@/components/ui/pressable-scale";
import { SceneState } from "@/components/ui/scene-state";
import { Text } from "@/components/ui/text";
import { AureyChatView } from "@/features/aurey/aurey-chat-view";
import { useAureyContext } from "@/features/aurey/aurey-context";
import { useAureyPresence } from "@/features/aurey/aurey-presence";
import {
  buildGroundingLine,
  scopeFromParams,
} from "@/features/aurey/aurey-routing";
import type {
  AureyScreenContext,
  AureyThreadScope,
} from "@/features/aurey/aurey.types";
import { useTheme } from "@/hooks/use-theme";

/**
 * The fullscreen view of Aurey — reached from the sheet's "espandi" action
 * (`AureyBubble`'s "apri a schermo intero"), which passes along which thread it
 * was showing so this continues the *same* conversation instead of
 * starting a new one. No `scopeType`/`scopeId` params means the global
 * thread, e.g. when opened directly (Home → "Altro" → Aurey).
 */
export default function AssistantScreen() {
  const { scopeType, scopeId } = useLocalSearchParams<{
    scopeType?: string;
    scopeId?: string;
  }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [loadFailed, setLoadFailed] = useState(false);
  // Bumping the key remounts the chat, which reloads its thread: that is the whole "Riprova".
  const [attempt, setAttempt] = useState(0);
  // The chat view reports "sta rispondendo" here; the header mark turns with it.
  const thinking = useAureyPresence()?.busy ?? false;

  const scope: AureyThreadScope = scopeFromParams(scopeType, scopeId);

  const screenContext: AureyScreenContext =
    scope === "global"
      ? { screen: "assistente" }
      : "examId" in scope
        ? { screen: "esame", examId: scope.examId }
        : "topicId" in scope
          ? { screen: "argomento", topicId: scope.topicId }
          : { screen: "sessione", sessionId: scope.sessionId };

  // The chat view loads the same context for itself; this copy only feeds the
  // header line, and the header is where the board puts it.
  const groundingLine = buildGroundingLine(useAureyContext(screenContext));

  if (loadFailed) {
    return (
      <SceneState
        kind="error"
        onRetry={() => {
          setLoadFailed(false);
          setAttempt((current) => current + 1);
        }}
      />
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <HeroHeader
        scene
        style={{
          paddingTop: insets.top + 9,
          paddingHorizontal: 20,
          paddingBottom: 20,
          gap: 14,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <IconButton
            icon="chevron-left"
            label="Indietro"
            tone="glass"
            onPress={() => router.back()}
          />
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Personalizza Aurey"
            // The board's tile is 40; 2 pt each side brings the touch target to 44.
            hitSlop={2}
            onPress={() => router.push("/assistant-style")}
            style={{
              width: 40,
              height: 40,
              borderRadius: theme.radius.dateBox,
              // The board's tile is 0.16 / 0.26 white; `badgeFill` and `ghostBorder` are the nearest tokens.
              backgroundColor: theme.hero.badgeFill,
              borderWidth: theme.borderWidth.hairline,
              borderColor: theme.hero.ghostBorder,
              boxShadow: theme.hero.glassHighlight,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <AureyMark size={26} color={theme.hero.on} thinking={thinking} />
          </PressableScale>
          <Text
            accessibilityRole="header"
            style={{
              ...theme.typeV2.aureyTitle,
              color: theme.hero.on,
              flex: 1,
            }}
          >
            Aurey
          </Text>
        </View>
        {groundingLine ? (
          <View
            style={{
              alignSelf: "flex-start",
              maxWidth: "100%",
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              height: 34,
              paddingHorizontal: 14,
              borderRadius: theme.radius.pill,
              backgroundColor: theme.hero.glassFill,
              borderWidth: theme.borderWidth.hairline,
              borderColor: theme.hero.glassBorder,
              boxShadow: theme.hero.glassHighlight,
            }}
          >
            <Breathe
              accessible={false}
              style={{
                width: 7,
                height: 7,
                borderRadius: 4,
                backgroundColor: theme.hero.on,
              }}
            />
            <Text
              numberOfLines={1}
              style={{
                ...theme.typeV2.eyebrow,
                color: theme.hero.on,
                flexShrink: 1,
              }}
            >
              Sta guardando {groundingLine}
            </Text>
          </View>
        ) : null}
      </HeroHeader>

      <AureyChatView
        key={attempt}
        scope={scope}
        screenContext={screenContext}
        // The green header above already says Aurey and what she is looking at.
        showsHeader={false}
        showsGrounding={false}
        onLoadError={() => setLoadFailed(true)}
        bottomInset={insets.bottom}
      />
    </View>
  );
}
