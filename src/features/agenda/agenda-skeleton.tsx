import { View } from 'react-native';

import { FadeIn } from '@/components/ui/fade-in';
import { Skeleton } from '@/components/ui/skeleton';
import { useTheme } from '@/hooks/use-theme';

const WIDTHS = [
  ['62%', '40%'],
  ['74%', '52%'],
  ['55%', '36%'],
] as const;

/**
 * Two day-groups (3 rows, then 2) in the shapes of the real list, so the data
 * landing changes what the blocks say and not where they are (board `sk`).
 * Each block is its own FadeIn sibling: the entrances must not nest.
 */
export function AgendaSkeleton() {
  const theme = useTheme();
  let count = 0;
  const nodes = [];

  for (let group = 0; group < 2; group += 1) {
    nodes.push(
      <FadeIn
        key={`h${group}`}
        delay={group * 90}
        duration={460}
        drift={10}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: group === 0 ? theme.spacing.xs : 26,
          paddingBottom: 10,
        }}>
        <Skeleton width={110} height={10} radius={5} tone="solid" />
        <Skeleton width={38} height={10} radius={5} tone="solid" />
      </FadeIn>,
    );
    count += 1;
    for (let row = 0; row < 3 - group; row += 1) {
      const [w1, w2] = WIDTHS[(row + group) % 3];
      nodes.push(
        <FadeIn
          key={`r${group}-${row}`}
          delay={count * 40}
          duration={460}
          drift={10}
          style={{
            flexDirection: 'row',
            gap: theme.spacing.md,
            paddingVertical: theme.spacing.md,
            borderTopWidth: row === 0 ? 0 : theme.borderWidth.hairline,
            borderTopColor: theme.colors.border,
          }}>
          <View style={{ width: 44, paddingTop: theme.spacing.xs }}>
            <Skeleton width={32} height={10} radius={5} tone="solid" />
          </View>
          <View style={{ width: 3, borderRadius: 2, backgroundColor: theme.colors.border }} />
          <View style={{ flex: 1, gap: theme.spacing.sm, paddingVertical: 3 }}>
            <Skeleton width={w1} height={12} radius={6} tone="solid" />
            <Skeleton width={w2} height={10} radius={5} tone="subtle" />
          </View>
        </FadeIn>,
      );
      count += 1;
    }
  }

  return (
    <View accessibilityState={{ busy: true }} accessibilityLabel="Caricamento dell'agenda">
      {nodes}
    </View>
  );
}
