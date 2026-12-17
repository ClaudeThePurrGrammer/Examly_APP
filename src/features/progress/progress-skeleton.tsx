import { View } from 'react-native';

import { Skeleton } from '@/components/ui/skeleton';
import { useTheme } from '@/hooks/use-theme';

/** Widths of the board's placeholder lines (share of the card). */
const EXAM_WIDTHS = ['46%', '58%', '40%'] as const;
const TOPIC_WIDTHS = ['60%', '48%', '66%', '52%'] as const;

/**
 * Loading layout of Progressi (ProgressiCaricamento in the board): green block
 * 132, label + card with three exam rows, label + card with four topic rows.
 * Every block is a `Skeleton tone="solid"`, which pulses 1 <-> 0.5 over 1400 ms
 * and stands still under reduced motion. They all start together, so they
 * breathe as one like the board's single wrapper.
 */
export function ProgressSkeleton() {
  const theme = useTheme();
  const card = {
    borderWidth: theme.borderWidth.hairline,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.card,
    backgroundColor: theme.colors.card,
  } as const;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      // 22 between the three blocks, the board's own gap (not a token).
      style={{ gap: 22 }}>
      <Skeleton height={132} radius={theme.radius.card} tone="solid" />

      <View style={{ gap: 10 }}>
        <Skeleton width={70} height={10} radius={5} tone="solid" />
        <View style={{ ...card, padding: theme.spacing.lg, gap: 18 }}>
          {EXAM_WIDTHS.map((width) => (
            <View key={width} style={{ gap: theme.spacing.sm }}>
              <Skeleton width={width} height={12} radius={6} tone="solid" />
              <Skeleton height={5} radius={3} tone="solid" />
            </View>
          ))}
        </View>
      </View>

      <View style={{ gap: 10 }}>
        <Skeleton width={100} height={10} radius={5} tone="solid" />
        <View style={{ ...card, overflow: 'hidden' }}>
          {TOPIC_WIDTHS.map((width, index) => (
            <View
              key={width}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: theme.spacing.md,
                paddingVertical: 14,
                paddingHorizontal: theme.spacing.lg,
                borderTopWidth: index > 0 ? theme.borderWidth.hairline : 0,
                borderTopColor: theme.colors.border,
              }}>
              <View style={{ flex: 1, gap: theme.spacing.sm }}>
                <Skeleton width={width} height={12} radius={6} tone="solid" />
                <Skeleton width={90} height={16} radius={8} tone="solid" />
              </View>
              <Skeleton width={30} height={12} radius={6} tone="solid" />
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}
