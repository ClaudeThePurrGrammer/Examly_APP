import { router, type Href } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AureyMark } from '@/components/ui/aurey-mark';
import { hapticFor } from '@/components/ui/haptics';
import { GradientFill } from '@/components/ui/hero';
import { Icon, type IconName } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { ProBadge } from '@/components/ui/pro-badge';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { CURRENT_PLAN, PRO_FEATURES, type ProFeatureId } from '@/features/paywall/plans';
import { useTheme } from '@/hooks/use-theme';

/** The initial's circle on Home (board: 44 pt). */
const AVATAR = 44;
/** Space between the circle and the menu that grows out of it. */
const MENU_GAP = 8;
const MENU_MAX_WIDTH = 320;
const SCREEN_MARGIN = 16;

type Anchor = { top: number; right: number };

type MenuItem = {
  key: string;
  label: string;
  /** Absent for Aurey: she is drawn with her own mark, never with an icon from the set. */
  icon?: IconName;
  href: Href;
  pro?: boolean;
};

const STUDY: MenuItem[] = [
  { key: 'profile', label: 'Profilo', icon: 'user', href: '/profile' },
  { key: 'exams', label: 'Esami', icon: 'exam', href: '/(tabs)/esami' },
  { key: 'materials', label: 'Materiali', icon: 'book', href: '/materials' },
];

const TOOLS: MenuItem[] = [
  { key: 'aurey', label: 'Aurey', href: '/assistant' },
  // A new route: the typed-routes list catches up the next time Expo starts.
  { key: 'timer', label: 'Timer', icon: 'clock', href: '/timer' as Href },
  { key: 'settings', label: 'Impostazioni', icon: 'settings', href: '/settings' },
];

/** The best model is Aurey's, so that row carries her mark (no icon). */
const PRO_ICONS: Record<ProFeatureId, IconName | undefined> = {
  'best-model': undefined,
  'deep-materials': 'search',
  'unlimited-exams': 'exam',
};

const PRO: MenuItem[] = PRO_FEATURES.map((feature) => ({
  key: feature.id,
  label: feature.title,
  icon: PRO_ICONS[feature.id],
  href: '/paywall',
  pro: true,
}));

/**
 * Home's initial circle and the menu it opens: a popover that grows out of the circle with the
 * same motion as Aurey's orb menu (240 ms, the `press` curve, a linear fade under Riduci movimento).
 * The Pro features are marked with the crown badge and all lead to the paywall: today everyone is
 * on Free, so none of them is unlocked.
 */
export function AccountMenu({ initial }: { initial: string }) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  // The host instance, not `View` itself: in RN 0.88 `View` is a function component.
  const anchorRef = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);

  const open = () => {
    void hapticFor('menuOpened');
    // Measured at the tap, like the orb's sheet: the circle's place depends on the header's layout.
    anchorRef.current?.measureInWindow((x, y, w, h) => {
      setAnchor({ top: y + h + MENU_GAP, right: Math.max(SCREEN_MARGIN, width - (x + w)) });
    });
  };

  const close = () => setAnchor(null);

  const go = (href: Href) => {
    setAnchor(null);
    router.push(href);
  };

  return (
    <>
      {/* marginTop 4 centres the 44 pt circle on the 52 pt date + title block, as the board's row does. */}
      <View ref={anchorRef} collapsable={false} style={{ marginTop: 4 }}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Menu del profilo"
          accessibilityHint="Apre profilo, strumenti e funzioni Pro"
          accessibilityState={{ expanded: anchor !== null }}
          onPress={open}
          style={{
            width: AVATAR,
            height: AVATAR,
            borderRadius: theme.radius.pill,
            backgroundColor: theme.colors.accentMuted,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          {initial ? (
            <Text
              style={{
                fontFamily: theme.fontFamily.semibold,
                fontSize: 18,
                lineHeight: 22,
                color: theme.colors.accent,
              }}>
              {initial}
            </Text>
          ) : (
            <Icon name="user" size={20} color={theme.colors.accent} />
          )}
        </PressableScale>
      </View>

      <Modal
        visible={anchor !== null}
        transparent
        animationType="none"
        // Android: the menu is placed in window coordinates, which include the status bar.
        statusBarTranslucent
        onRequestClose={close}>
        <Pressable
          accessibilityLabel="Chiudi il menu"
          onPress={close}
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.scrimLight }]}
        />
        {anchor ? <MenuPanel anchor={anchor} onSelect={go} /> : null}
      </Modal>
    </>
  );
}

/** Grows out of the circle's centre; the animation runs on mount. */
function MenuPanel({ anchor, onSelect }: { anchor: Anchor; onSelect: (href: Href) => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const progress = useSharedValue(0);
  const onFree = CURRENT_PLAN === 'free';

  const menuWidth = Math.min(MENU_MAX_WIDTH, width - SCREEN_MARGIN * 2);
  const maxHeight = Math.max(220, height - anchor.top - insets.bottom - SCREEN_MARGIN);

  useEffect(() => {
    progress.set(
      withTiming(1, {
        duration: reducedMotion ? theme.motion.duration.reduced : theme.motion.duration.menu,
        easing: reducedMotion ? Easing.linear : theme.motion.easing.press,
      }),
    );
    // Runs once at mount of this dedicated component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const style = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: reducedMotion
      ? []
      : [{ translateY: (1 - progress.get()) * -6 }, { scale: 0.92 + progress.get() * 0.08 }],
  }));

  return (
    <Animated.View
      accessibilityRole="menu"
      accessibilityLabel="Profilo e strumenti"
      style={[
        {
          position: 'absolute',
          top: anchor.top,
          right: anchor.right,
          width: menuWidth,
          maxHeight,
          borderRadius: theme.radius.menu,
          backgroundColor: theme.colors.card,
          borderWidth: theme.borderWidth.hairline,
          borderColor: theme.colors.border,
          boxShadow: theme.elevation.menu,
          // The circle's centre: half a circle in from the menu's right edge, the gap plus half a
          // circle above its top. React Native requires all three values (x, y, z).
          transformOrigin: [menuWidth - AVATAR / 2, -(MENU_GAP + AVATAR / 2), 0],
        },
        style,
      ]}>
      {/* Clipped to the menu's corners here, not on the outer view, so the shadow is not cut on iOS. */}
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        style={{ borderRadius: theme.radius.menu - 1, overflow: 'hidden' }}
        contentContainerStyle={{ padding: 6 }}>
        {onFree ? <ProBanner onPress={() => onSelect('/paywall')} /> : null}
        <MenuGroup title="Il tuo studio" items={STUDY} onSelect={onSelect} first={!onFree} />
        <MenuGroup title="Strumenti" items={TOOLS} onSelect={onSelect} />
        {onFree ? <MenuGroup title="Funzioni Pro" items={PRO} onSelect={onSelect} /> : null}
      </ScrollView>
    </Animated.View>
  );
}

/** The door to the paywall at the top of the menu, in the green of the Pro scene. */
function ProBanner({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  return (
    <PressableScale
      accessibilityRole="menuitem"
      accessibilityLabel="Passa a Examly Pro"
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 12,
        borderRadius: theme.radius.md,
        overflow: 'hidden',
      }}>
      <GradientFill gradient={theme.hero.card} />
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: theme.radius.pill,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.hero.glassFill,
          borderWidth: theme.borderWidth.hairline,
          borderColor: theme.hero.glassBorder,
        }}>
        <Icon name="crown" size={18} strokeWidth={1.9} color={theme.hero.on} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ ...theme.typeV2.rowTitle, color: theme.hero.on }}>Passa a Examly Pro</Text>
        <Text style={{ ...theme.typeV2.footnote, color: theme.hero.onMuted }}>
          Esami illimitati e più Aurey
        </Text>
      </View>
      <Icon name="chevron-right" size={18} strokeWidth={2} color={theme.hero.on} />
    </PressableScale>
  );
}

function MenuGroup({
  title,
  items,
  onSelect,
  first = false,
}: {
  title: string;
  items: MenuItem[];
  onSelect: (href: Href) => void;
  first?: boolean;
}) {
  const theme = useTheme();
  return (
    <View>
      {first ? null : (
        <View
          style={{
            height: theme.borderWidth.hairline,
            backgroundColor: theme.colors.separator,
            marginHorizontal: 10,
            marginTop: 6,
          }}
        />
      )}
      <Text
        accessibilityRole="header"
        style={{
          ...theme.typeV2.sectionLabel,
          fontFamily: theme.fontFamily.semibold,
          letterSpacing: 0.88,
          textTransform: 'uppercase',
          color: theme.colors.textSubtle,
          paddingHorizontal: 10,
          paddingTop: 12,
          paddingBottom: 4,
        }}>
        {title}
      </Text>
      {items.map((item) => (
        <MenuRow key={item.key} item={item} onPress={() => onSelect(item.href)} />
      ))}
    </View>
  );
}

function MenuRow({ item, onPress }: { item: MenuItem; onPress: () => void }) {
  const theme = useTheme();
  return (
    <PressableScale
      accessibilityRole="menuitem"
      accessibilityLabel={item.pro ? `${item.label}, funzione Pro` : item.label}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        paddingHorizontal: 10,
        borderRadius: theme.radius.md,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: pressed ? theme.colors.muted : 'transparent',
      })}>
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: theme.radius.pill,
          backgroundColor: theme.colors.accentMuted,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {item.icon ? (
          <Icon name={item.icon} size={16} strokeWidth={2} color={theme.colors.accent} />
        ) : (
          <AureyMark size={18} decorative />
        )}
      </View>
      <Text
        numberOfLines={1}
        style={{
          fontFamily: theme.fontFamily.medium,
          fontSize: 15,
          lineHeight: 20,
          color: theme.colors.text,
          flexShrink: 1,
        }}>
        {item.label}
      </Text>
      {item.pro ? <ProBadge /> : null}
    </PressableScale>
  );
}
