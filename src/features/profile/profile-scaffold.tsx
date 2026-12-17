import { router, usePathname } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { RefreshControl, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { useAureyScrollReporter } from '@/features/aurey/aurey-presence';
import { isAureyHidden } from '@/features/aurey/aurey-routing';
import { useTheme } from '@/hooks/use-theme';

/** Room for Aurey's bubble at the bottom, the same clearance `ScreenScaffold` keeps. */
const AUREY_BUBBLE_CLEARANCE = 76;
/** Board: the fixed buttons sit 9 pt under the status bar (top 56 on an iPhone 14). */
const BUTTON_TOP_OFFSET = 9;
/** Board: side margin 24, circles 44. */
const SIDE_INSET = 24;
const BUTTON_SIZE = 44;
/** Header padding-top on the board is 120 on a 47 pt status bar; the rest (73) is constant. */
export const PROFILE_HEADER_TOP_OFFSET = 73;

function GlassButton({
  icon,
  label,
  size,
  disabled = false,
  onPress,
}: {
  icon: IconName;
  label: string;
  size: number;
  disabled?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={onPress}
      style={{
        opacity: disabled ? 0.6 : 1,
        width: BUTTON_SIZE,
        height: BUTTON_SIZE,
        borderRadius: theme.radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        // The strong wash (0.72) because there is no blur behind it in RN: it
        // has to read on the header's lightest corner by itself.
        backgroundColor: theme.hero.backOnHeaderStrong,
        borderWidth: theme.borderWidth.hairline,
        borderColor: theme.hero.glassBorder,
      }}>
      <Icon name={icon} size={size} strokeWidth={1.9} color={theme.hero.on} />
    </PressableScale>
  );
}

/**
 * Page frame of Profilo: back on the left, "Modifica profilo" on the right (Impostazioni is a row
 * of the page's list). `DetailScaffold` draws its buttons with the light wash, so the frame is
 * rebuilt here with the board's strong glass buttons. Scroll reporting and Aurey's clearance match
 * the other scaffolds.
 */
export function ProfileScaffold({
  onRefresh,
  onEdit,
  editDisabled = false,
  children,
}: {
  onRefresh?: () => Promise<void>;
  onEdit: () => void;
  /** While the profile loads there is nothing to edit yet. */
  editDisabled?: boolean;
  children: ReactNode;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const onScroll = useAureyScrollReporter();
  const [refreshing, setRefreshing] = useState(false);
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
        onScroll={onScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 + bottomClearance }}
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

      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          top: insets.top + BUTTON_TOP_OFFSET,
          left: SIDE_INSET,
          right: SIDE_INSET,
          flexDirection: 'row',
          justifyContent: 'space-between',
        }}>
        <GlassButton icon="chevron-left" label="Indietro" size={20} onPress={() => router.back()} />
        <GlassButton
          icon="pencil"
          label="Modifica profilo"
          size={18}
          disabled={editDisabled}
          onPress={onEdit}
        />
      </View>
    </View>
  );
}
