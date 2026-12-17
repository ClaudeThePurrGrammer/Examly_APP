import { router, usePathname } from 'expo-router';
import { useState, type ReactNode, type RefObject } from 'react';
import { RefreshControl, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/ui/icon-button';
import { useAureyScrollReporter } from '@/features/aurey/aurey-presence';
import { isAureyHidden } from '@/features/aurey/aurey-routing';
import { useTheme } from '@/hooks/use-theme';

/** Room for Aurey's bubble at the bottom, the same clearance `ScreenScaffold` keeps. */
const AUREY_BUBBLE_CLEARANCE = 76;
/** Board: the fixed buttons sit 9 pt under the status bar (top 56 on an iPhone 14). */
const BUTTON_TOP_OFFSET = 9;
/** Header padding-top = button offset + 44 + 16 (board: 116 = 56 + 60). */
export const DETAIL_HEADER_TOP_OFFSET = BUTTON_TOP_OFFSET + 60;

export type DetailScaffoldProps = {
  /** While loading the buttons sit on the page, not on the green, so they turn white. */
  overHeader: boolean;
  /** The trailing "Altre azioni" button; omitted when there is nothing to act on. */
  onMore?: () => void;
  /** Extra trailing control (Profilo's gear), shown before `onMore`. */
  trailing?: ReactNode;
  onRefresh?: () => Promise<void>;
  /** Side margin of the fixed buttons: 20 on the detail boards, 24 on Profilo's. */
  inset?: number;
  /** Lets the page scroll itself, e.g. to the study path's current node. */
  scrollRef?: RefObject<Animated.ScrollView | null>;
  /**
   * Scroll offset where the green header has gone up under the buttons. Past it a bar in the page
   * colour fades in behind them, so they no longer sit on top of the content. Unset: no bar.
   */
  solidBarAfter?: number;
  children: ReactNode;
};

/**
 * Page frame for Dettaglio esame and Scheda argomento.
 *
 * Not `ScreenScaffold`: these pages open on a green header that runs to the
 * top edge, under the status bar, with the title inside it — a large title
 * above it (ScreenScaffold's whole job) would sit on the page colour above
 * the green. The back and menu buttons stay fixed while the page scrolls,
 * as on the boards. Scroll reporting and Aurey's clearance match
 * `ScreenScaffold`, so the bubble behaves the same.
 */
export function DetailScaffold({
  overHeader,
  onMore,
  trailing,
  onRefresh,
  inset = 20,
  scrollRef,
  solidBarAfter,
  children,
}: DetailScaffoldProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const scrollY = useSharedValue(0);
  const onScroll = useAureyScrollReporter(scrollY);
  const barHeight = insets.top + BUTTON_TOP_OFFSET + 44 + 10;
  const barAt = solidBarAfter === undefined ? null : Math.max(0, solidBarAfter - barHeight);
  const barStyle = useAnimatedStyle(() => ({
    opacity:
      barAt === null ? 0 : interpolate(scrollY.value, [barAt - 24, barAt], [0, 1], Extrapolation.CLAMP),
  }));
  const [refreshing, setRefreshing] = useState(false);
  const tone = overHeader ? 'onHeader' : 'neutral';
  const bottomClearance = isAureyHidden(pathname) ? 0 : AUREY_BUBBLE_CLEARANCE;

  const refresh = onRefresh
    ? async () => {
        setRefreshing(true);
        await onRefresh();
        setRefreshing(false);
      }
    : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Animated.ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        // iOS only: lifts the content when the keyboard opens, for the pages that hold a form.
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ gap: 22, paddingBottom: insets.bottom + 40 + bottomClearance }}
        refreshControl={
          refresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              // The spinner appears over the green header.
              tintColor={theme.hero.on}
              colors={[theme.colors.accent]}
            />
          ) : undefined
        }>
        {children}
      </Animated.ScrollView>

      {barAt !== null ? (
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: barHeight,
              backgroundColor: theme.colors.background,
              borderBottomWidth: theme.borderWidth.hairline,
              borderBottomColor: theme.colors.border,
            },
            barStyle,
          ]}
        />
      ) : null}

      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          top: insets.top + BUTTON_TOP_OFFSET,
          left: inset,
          right: inset,
          flexDirection: 'row',
          justifyContent: 'space-between',
        }}>
        <IconButton
          icon="chevron-left"
          label="Indietro"
          tone={tone}
          size={20}
          // 44 in both tones: at 42 the neutral (loading) buttons jumped 2 pt
          // when the green header replaced them.
          diameter={44}
          onPress={() => router.back()}
        />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {trailing}
          {onMore ? (
            <IconButton
              icon="more"
              label="Altre azioni"
              tone={tone}
              size={20}
              diameter={44}
              onPress={onMore}
            />
          ) : null}
        </View>
      </View>
    </View>
  );
}
