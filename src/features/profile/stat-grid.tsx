import { View } from 'react-native';

import { GradientFill } from '@/components/ui/hero';
import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

export type StatTile = {
  key: string;
  icon: IconName;
  label: string;
  value: string;
  caption: string;
};

/**
 * Profilo's four figures as a 2 × 2 grid of tiles; the first row overlaps the green header. Each
 * tile has a faint wash of the accent in its lower corner, the only colour on it besides the figure,
 * so the four read as one family. Figures are tabular so they do not jitter when a value changes.
 */
export function StatGrid({ tiles }: { tiles: readonly StatTile[] }) {
  const rows = [tiles.slice(0, 2), tiles.slice(2, 4)].filter((row) => row.length > 0);

  return (
    <View style={{ gap: 12 }}>
      {rows.map((row) => (
        <View key={row.map((tile) => tile.key).join('-')} style={{ flexDirection: 'row', gap: 12 }}>
          {row.map((tile) => (
            <Tile key={tile.key} tile={tile} />
          ))}
        </View>
      ))}
    </View>
  );
}

function Tile({ tile }: { tile: StatTile }) {
  const theme = useTheme();
  // Same hue fully transparent, so the wash fades into the card instead of through grey.
  const clear = `${theme.colors.accentMuted.slice(0, 7)}00`;

  return (
    // Two layers, as in `HeroCard`: the outer one carries the shadow, the inner one clips the wash.
    <View
      accessible
      accessibilityLabel={`${tile.label}: ${tile.value}, ${tile.caption}`}
      style={{ flex: 1, borderRadius: theme.radius.card, boxShadow: theme.elevation.capsule }}>
      <View
        style={{
          flex: 1,
          minHeight: 118,
          padding: 16,
          gap: 10,
          borderRadius: theme.radius.card,
          overflow: 'hidden',
          backgroundColor: theme.colors.card,
          borderWidth: theme.borderWidth.hairline,
          borderColor: theme.colors.border,
        }}>
        <GradientFill
          gradient={{
            angle: 150,
            stops: [
              ['0', clear],
              ['0.55', clear],
              ['1', theme.colors.accentMuted],
            ],
          }}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View
            style={{
              width: 26,
              height: 26,
              borderRadius: theme.radius.pill,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: theme.colors.accentMuted,
            }}>
            <Icon name={tile.icon} size={14} strokeWidth={2} color={theme.colors.accent} />
          </View>
          <Text
            numberOfLines={1}
            style={{ ...theme.typeV2.metaLabel, color: theme.colors.textMuted, flexShrink: 1 }}>
            {tile.label}
          </Text>
        </View>
        <View style={{ gap: 1 }}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
            style={{
              fontFamily: theme.fontFamily.semibold,
              fontSize: 30,
              lineHeight: 36,
              letterSpacing: -0.9,
              color: theme.colors.accent,
              fontVariant: ['tabular-nums'],
            }}>
            {tile.value}
          </Text>
          <Text numberOfLines={2} style={{ ...theme.typeV2.meta, color: theme.colors.textSubtle }}>
            {tile.caption}
          </Text>
        </View>
      </View>
    </View>
  );
}
