import type { ReactNode } from 'react';
import { View } from 'react-native';

import { FadeIn } from '@/components/ui/fade-in';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

export type TabEmptyStateProps = {
  /** The 24 pt glyph drawn inside the 56 pt circle. */
  icon: ReactNode;
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
};

/**
 * The empty scene of a tab (EsamiVuoto, HomeVuota): a 56 pt circle, title 17,
 * text 14, a 48 pt button without icon, centred in the space the scaffold
 * leaves. Not `EmptyState`, which draws the 76 pt book and an icon button.
 * The caller gives the scaffold `flexGrow: 1` and the 140 pt bottom padding.
 */
export function TabEmptyState({ icon, title, description, actionLabel, onAction }: TabEmptyStateProps) {
  const theme = useTheme();

  return (
    <FadeIn
      delay={60}
      // Announce the empty scene when it replaces the loading skeleton.
      role="status"
      accessibilityLiveRegion="polite"
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 40 }}>
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: theme.radius.pill,
          backgroundColor: theme.colors.muted,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 6,
        }}>
        {icon}
      </View>
      <Text
        accessibilityRole="header"
        style={{
          ...theme.typeV2.sheetTitle,
          fontSize: 17,
          lineHeight: 24,
          letterSpacing: -0.17,
          textAlign: 'center',
        }}>
        {title}
      </Text>
      <Text
        style={{
          ...theme.typeV2.bodySmall,
          color: theme.colors.textMuted,
          textAlign: 'center',
          maxWidth: 290,
        }}>
        {description}
      </Text>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={actionLabel}
        onPress={onAction}
        style={{
          marginTop: 12,
          height: 48,
          paddingHorizontal: 24,
          borderRadius: theme.radius.pill,
          backgroundColor: theme.colors.accentFill,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Text
          style={{
            ...theme.typeV2.bodyCompact,
            fontFamily: theme.fontFamily.semibold,
            color: theme.colors.onAccentFill,
          }}>
          {actionLabel}
        </Text>
      </PressableScale>
    </FadeIn>
  );
}
