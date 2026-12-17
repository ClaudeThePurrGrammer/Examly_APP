import { View } from 'react-native';

import { Skeleton } from '@/components/ui/skeleton';
import { useTheme } from '@/hooks/use-theme';

/**
 * The page under the header while Profilo loads, laid out like the loaded one (the 2 × 2 figures,
 * the priority tile, two small tiles, the study card). The first row of tiles is plain bordered
 * cards, as the capsule was on the board, because it sits across the green; the rest are pulsing
 * `border` blocks.
 */
export function ProfileSkeleton() {
  const theme = useTheme();
  const block = theme.radius.card;
  const plain = {
    flex: 1,
    height: 118,
    borderRadius: block,
    backgroundColor: theme.colors.card,
    borderWidth: theme.borderWidth.hairline,
    borderColor: theme.colors.border,
  } as const;

  return (
    <View
      style={{ gap: 22, marginTop: -34 }}
      accessibilityState={{ busy: true }}
      accessibilityLabel="Carico il profilo">
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={plain} />
          <View style={plain} />
        </View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Skeleton tone="solid" height={118} radius={block} />
          </View>
          <View style={{ flex: 1 }}>
            <Skeleton tone="solid" height={118} radius={block} />
          </View>
        </View>
      </View>
      <Skeleton tone="solid" height={88} radius={block} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Skeleton tone="solid" height={84} radius={block} />
        </View>
        <View style={{ flex: 1 }}>
          <Skeleton tone="solid" height={84} radius={block} />
        </View>
      </View>
      <Skeleton tone="solid" height={200} radius={block} />
    </View>
  );
}
