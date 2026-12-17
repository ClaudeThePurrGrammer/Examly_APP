import type { ReactNode } from 'react';
import { RefreshControl, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';

import { BackButton } from '@/components/ui/back-button';
import { FadeIn } from '@/components/ui/fade-in';
import { Text } from '@/components/ui/text';
import { useAureyPresence } from '@/features/aurey/aurey-presence';
import { isAureyHidden } from '@/features/aurey/aurey-routing';
import { useTheme } from '@/hooks/use-theme';

/** Standard iOS nav-bar content height, below the safe-area inset. */
const COMPACT_BAR_HEIGHT = 44;
/** Scroll distance over which the large title fades out and the bar appears. */
const TITLE_TRANSITION_RANGE = 56;
/** The launcher's 56pt bubble plus the air it keeps around itself. */
const AUREY_BUBBLE_CLEARANCE = 76;

export type ScreenScaffoldProps = {
  title: string;
  subtitle?: string;
  /** Small line *above* the title — Home v2's date ("Sabato 3 ottobre"). */
  eyebrow?: string;
  /** Overrides the large-title type, e.g. v2's 28/34 `pageTitle`. */
  titleStyle?: StyleProp<TextStyle>;
  /**
   * Rendered at the right-hand end of the title's own row — the same height as
   * Home's "+", profile and settings buttons. It scrolls with the page but
   * never fades, so it is either fully there or gone behind the bar.
   */
  headerActions?: ReactNode;
  onRefresh?: () => void | Promise<void>;
  refreshing?: boolean;
  /**
   * Extra bottom clearance beyond the safe area — pass `useBottomTabBarHeight()`
   * on a screen that sits inside the tab navigator, so content isn't hidden
   * under the floating translucent tab bar. Stack screens can omit this.
   */
  bottomInset?: number;
  contentContainerStyle?: StyleProp<ViewStyle>;
  /**
   * Shows the leading back arrow. Explicit, not derived from
   * `router.canGoBack()` — that call isn't reactive during render, and
   * happens to be `true` even for a tab root (Esami, Progressi) because
   * the stack still has history from screens pushed *before* the tab.
   * Pass `true` only for a screen actually reached by pushing (materials,
   * settings, profile) — default `false`.
   */
  showsBackButton?: boolean;
  children: ReactNode;
};

/**
 * The one page skeleton every top-level screen shares: a large title that
 * scrolls away, and a bar that appears in its place holding the back button
 * and the page's actions. The transition is driven by a Reanimated worklet
 * reacting to the scroll offset, so it runs on the UI thread regardless of
 * what the JS thread is doing — no dropped frames tied to app logic.
 *
 * The bar carries no compact title. `UINavigationBar.prefersLargeTitles`
 * puts one there, but here it landed on top of whatever the page was
 * scrolling past and the two sets of words fought each other. The page is
 * one tap deep from wherever you came from; it doesn't need to name itself
 * twice.
 *
 * `headerActions` sit on the title's own row, not up in the bar. In the bar
 * they were vertically centred in 44pt below the status bar — about 20pt
 * higher than Home's "+", which lives beside its greeting — so the same
 * button sat at two different heights depending on the tab. On a tab root the
 * title block therefore starts at `insets.top + spacing.xl`, exactly where
 * Home's does, and the bar stays behind as the scroll backdrop it is. A
 * pushed screen keeps the full bar height, because its back button is sitting
 * in there and the title can't be allowed to run into it.
 */
export function ScreenScaffold({
  title,
  subtitle,
  eyebrow,
  titleStyle,
  headerActions,
  onRefresh,
  refreshing = false,
  bottomInset,
  contentContainerStyle,
  showsBackButton = false,
  children,
}: ScreenScaffoldProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const presence = useAureyPresence();
  const scrollY = useSharedValue(0);
  // Only used when the provider isn't mounted, so the worklet below always
  // has a concrete shared value to write to.
  const detachedScrollY = useSharedValue(0);

  // One handler, two readers: the large-title transition below, and Aurey's
  // bubble, which tucks itself away while the page scrolls down.
  const aureyScrollY = presence?.scrollY ?? detachedScrollY;
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
    aureyScrollY.value = event.contentOffset.y;
  });

  const barBackgroundStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, TITLE_TRANSITION_RANGE], [0, 1], Extrapolation.CLAMP),
  }));

  const largeTitleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, TITLE_TRANSITION_RANGE * 0.8], [1, 0], Extrapolation.CLAMP),
    transform: [
      {
        translateY: interpolate(scrollY.value, [0, TITLE_TRANSITION_RANGE], [0, -8], Extrapolation.CLAMP),
      },
    ],
  }));

  const barHeight = insets.top + COMPACT_BAR_HEIGHT;
  // At rest the bar is fully transparent, so content is free to start above
  // its bottom edge: on a tab root it starts where Home's greeting starts.
  // With a back button in the bar, it can't — hence the full bar height.
  const headerTopPadding = showsBackButton ? barHeight : insets.top + theme.spacing.xl;
  // Room for Aurey's launcher, on the screens that show it. The bubble parks
  // bottom-right over whatever is there, so without this the last row of a
  // list — or an exam's "Costruisci piano di studio" — could never be
  // scrolled out from under it. It isn't the bubble that moves; it's the
  // page that gains somewhere to go.
  const bubbleClearance = isAureyHidden(pathname) ? 0 : AUREY_BUBBLE_CLEARANCE;
  const bottomPadding = (bottomInset ?? insets.bottom) + theme.spacing['2xl'] + bubbleClearance;

  return (
    // `background`, not `grouped`: Home and the stack screens already sit on
    // it, so the four tab roots were the only pages in the app with a
    // different paper. Cards separate by shadow now, not by page tone.
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        // So a tap on a button lands straight away when the keyboard is up,
        // instead of being swallowed to dismiss it first.
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={[
          {
            paddingTop: headerTopPadding,
            paddingHorizontal: theme.spacing.xl,
            paddingBottom: bottomPadding,
            gap: theme.spacing.xl,
          },
          contentContainerStyle,
        ]}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.colors.accent}
              colors={[theme.colors.accent]}
            />
          ) : undefined
        }>
        {/* Delay 0 beside the sections' 0/60/120: siblings, not nested, so the
            board's `rise` of the title block does not add to theirs. */}
        <FadeIn style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.sm }}>
          {/* Only the words fade on scroll. The buttons stay solid and simply
              travel up with the page until the opaque bar covers them —
              a half-transparent button you can still press is worse than one
              that has plainly left. */}
          <Animated.View style={[{ flex: 1, gap: theme.spacing.xs }, eyebrow && { gap: 2 }, largeTitleStyle]}>
            {eyebrow ? (
              <Text style={{ ...theme.typeV2.eyebrow, color: theme.colors.textMuted }}>{eyebrow}</Text>
            ) : null}
            <Text variant="body" style={[theme.typeScale.largeTitle, titleStyle]}>
              {title}
            </Text>
            {subtitle ? (
              <Text variant="body" tone="muted">
                {subtitle}
              </Text>
            ) : null}
          </Animated.View>

          {headerActions ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
              {headerActions}
            </View>
          ) : null}
        </FadeIn>

        {children}
      </Animated.ScrollView>

      <View
        pointerEvents="box-none"
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: barHeight, zIndex: 1 }}>
        <Animated.View
          pointerEvents="none"
          style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, barBackgroundStyle]}>
          {/* Fully opaque, not the `Material` wash: this bar sits over
              scrolling content, and anything showing through it turns the
              back button into a smudge. */}
          <View
            style={{
              flex: 1,
              backgroundColor: theme.colors.background,
              borderBottomWidth: theme.borderWidth.hairline,
              borderBottomColor: theme.colors.separator,
            }}
          />
        </Animated.View>

        <View pointerEvents="box-none" style={{ flex: 1, paddingTop: insets.top, justifyContent: 'center' }}>
          {showsBackButton ? (
            <View
              pointerEvents="box-none"
              style={{ position: 'absolute', left: theme.spacing.lg, flexDirection: 'row' }}>
              <BackButton />
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}
