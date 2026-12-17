import { Children, isValidElement, type ReactNode } from 'react';
import { View } from 'react-native';

import { LIST_ROW_LEADING_INSET } from '@/components/ui/list-row';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

export type ListSectionProps = {
  /** Small-caps eyebrow above the group, e.g. "ASPETTO". Omit for an unlabeled group. */
  title?: string;
  /** Muted note below the group, for context that doesn't belong in a row. */
  footer?: string;
  /** Separator indent. Pass `LIST_ROW_LEADING_INSET_LG` when the rows use `tileSize="lg"`. */
  leadingInset?: number;
  /**
   * The Impostazioni v2 group: 11/600 label tracked +0.08em, 12/17 footer, soft
   * card shadow and separators inset 16 from both edges (not aligned under the
   * title). Opt-in; the other callers keep the hairline card.
   */
  v2?: boolean;
  children: ReactNode;
};

/**
 * An "inset grouped" section: one rounded card holding every row, separated
 * by hairlines indented to align under the row title — never a gap between
 * separate cards (docs/design-language.md §5, pattern B). Rows come from
 * `ListRow`; destructive rows render without the indent, since they have no
 * icon column to align under.
 */
export function ListSection({
  title,
  footer,
  leadingInset = LIST_ROW_LEADING_INSET,
  v2 = false,
  children,
}: ListSectionProps) {
  const theme = useTheme();
  const rows = Children.toArray(children).filter(isValidElement);

  return (
    <View style={{ gap: theme.spacing.sm }}>
      {title && v2 ? (
        <Text
          accessibilityRole="header"
          style={{
            // 11/600 +0.88: sectionLabel is medium and tracks 0.06em, the board's 0.08em.
            ...theme.typeV2.sectionLabel,
            fontFamily: theme.fontFamily.semibold,
            letterSpacing: 0.88,
            textTransform: 'uppercase',
            color: theme.colors.textSubtle,
            paddingLeft: 4,
          }}>
          {title}
        </Text>
      ) : title ? (
        <Text
          variant="body"
          tone="subtle"
          // Uppercased in style so assistive tech reads a word, not letters.
          style={[theme.typeScale.footnote, { letterSpacing: 0.4, textTransform: 'uppercase' }]}>
          {title}
        </Text>
      ) : null}

      <View
        style={{
          backgroundColor: theme.colors.card,
          borderRadius: theme.radius.card,
          borderWidth: theme.borderWidth.hairline,
          borderColor: theme.colors.border,
          overflow: 'hidden',
          ...(v2 ? { boxShadow: theme.elevation.card } : null),
        }}>
        {rows.map((row, index) => (
          <View key={index}>
            {index > 0 ? (
              <View
                style={{
                  ...(v2 ? { marginHorizontal: 16 } : { marginLeft: leadingInset }),
                  height: theme.borderWidth.hairline,
                  backgroundColor: theme.colors.separator,
                }}
              />
            ) : null}
            {row}
          </View>
        ))}
      </View>

      {footer && v2 ? (
        <Text
          style={{
            fontFamily: theme.fontFamily.regular,
            fontSize: 12,
            lineHeight: 17,
            color: theme.colors.textSubtle,
            paddingHorizontal: 4,
          }}>
          {footer}
        </Text>
      ) : footer ? (
        <Text variant="caption" tone="subtle">
          {footer}
        </Text>
      ) : null}
    </View>
  );
}
