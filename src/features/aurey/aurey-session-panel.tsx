import { useEffect, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { AureyMark } from '@/components/ui/aurey-mark';
import { Icon } from '@/components/ui/icon';
import { Material } from '@/components/ui/material';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { AureyChatView } from '@/features/aurey/aurey-chat-view';
import { QUIZ_QUICK_ACTION, buildSessionQuickActions } from '@/features/aurey/aurey-session';
import { AureySessionQuiz } from '@/features/aurey/aurey-session-quiz';
import type { AureyScreenContext, AureyThreadScope } from '@/features/aurey/aurey.types';
import { useTheme } from '@/hooks/use-theme';
import type { MasteryLevel, Topic } from '@/types';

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
  const { height: windowHeight } = useWindowDimensions();
  const [showQuiz, setShowQuiz] = useState(false);
  const [everOpened, setEverOpened] = useState(false);

  const collapsedHeight = TAB_HEIGHT + bottomInset;
  const openHeight = windowHeight * OPEN_RATIO;
  const height = useSharedValue(collapsedHeight);

  useEffect(() => {
    height.value = withTiming(open ? openHeight : collapsedHeight, {
      duration: theme.motion.duration.base,
    });
    if (open) setEverOpened(true);
    else setShowQuiz(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, openHeight, collapsedHeight]);

  const animatedStyle = useAnimatedStyle(() => ({ height: height.value }));

  const quickActions = buildSessionQuickActions(topic?.title ?? null);

  return (
    <Animated.View
      style={[
        {
          borderTopLeftRadius: theme.radius.sheet,
          borderTopRightRadius: theme.radius.sheet,
          overflow: 'hidden',
        },
        animatedStyle,
      ]}>
      <Material style={{ flex: 1 }}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={open ? 'Chiudi Aurey' : 'Apri Aurey'}
          onPress={onToggle}
          style={{
            height: TAB_HEIGHT,
            paddingBottom: open ? 0 : bottomInset,
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.spacing.sm,
            paddingHorizontal: theme.spacing.lg,
            borderBottomWidth: open ? theme.borderWidth.hairline : 0,
            borderBottomColor: theme.colors.separator,
          }}>
          <AureyMark size={20} />
          <Text variant="bodyMedium" style={{ flex: 1 }}>
            Aurey
          </Text>
          <View style={{ transform: [{ rotate: open ? '90deg' : '-90deg' }] }}>
            <Icon name="chevron-right" size={16} color={theme.colors.textSubtle} />
          </View>
        </PressableScale>

        {everOpened ? (
          <View style={{ flex: 1 }}>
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
      </Material>
    </Animated.View>
  );
}
