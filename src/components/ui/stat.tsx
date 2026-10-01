import { View, type StyleProp, type ViewStyle } from 'react-native';

import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

/**
 * What the number *means*, not what color to paint it — the mapping to a
 * token lives here so no screen picks a color for a metric by hand.
 * `attention` is the warm family's whole reason to exist (a topic behind,
 * a deadline close, a session skipped).
 */
export type StatTone = 'neutral' | 'accent' | 'attention';

export type StatSize = 'md' | 'lg';

export type StatProps = {
  /** The number itself, already formatted — "75%", "12", "1h 30m". */
  value: string;
  /** What it counts, in lowercase running words: "giorni all'esame". */
  label: string;
  /** One short line of context under the label, when the number alone would be cold. */
  caption?: string;
  tone?: StatTone;
  /** `lg` is the one hero metric on a screen; `md` sits in a row of two or three. */
  size?: StatSize;
  align?: 'left' | 'center';
  style?: StyleProp<ViewStyle>;
};

/**
 * A number treated as a graphic element rather than as a line of text: the
 * figure large and tone-colored, its meaning small and quiet underneath.
 * Used for preparation percentage, days to an exam, minutes in a plan —
 * numbers that used to render as ordinary body copy inside a row.
 */
export function Stat({
  value,
  label,
  caption,
  tone = 'neutral',
  size = 'md',
  align = 'left',
  style,
}: StatProps) {
  const theme = useTheme();

  const valueColor =
    tone === 'accent'
      ? theme.colors.accent
      : tone === 'attention'
        ? theme.colors.warm
        : theme.colors.text;

  return (
    <View style={[{ gap: theme.spacing.xs, alignItems: align === 'center' ? 'center' : 'flex-start' }, style]}>
      <Text
        variant="body"
        numberOfLines={1}
        // At the largest system text sizes a figure like "1h 30m" would
        // otherwise be truncated inside a row of two Stats — shrink it
        // instead of cutting it.
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        style={[
          size === 'lg' ? theme.typeScale.largeTitle : theme.typeScale.title1,
          { color: valueColor },
        ]}>
        {value}
      </Text>

      <View style={{ gap: 2, alignItems: align === 'center' ? 'center' : 'flex-start' }}>
        <Text
          variant="label"
          tone="muted"
          // Uppercased in style, not in the string: a screen reader given
          // "PREPARAZIONE" may spell it out letter by letter.
          style={[{ textTransform: 'uppercase' }, align === 'center' ? { textAlign: 'center' } : null]}>
          {label}
        </Text>
        {caption ? (
          <Text
            variant="caption"
            tone="subtle"
            style={align === 'center' ? { textAlign: 'center' } : undefined}>
            {caption}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
