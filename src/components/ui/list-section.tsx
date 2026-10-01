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
  children: ReactNode;
};

/**
 * An "inset grouped" section: one rounded card holding every row, separated
 * by hairlines indented to align under the row title — never a gap between
 * separate cards (docs/design-language.md §5, pattern B). Rows come from
 * `ListRow`; destructive rows render without the indent, since they have no
 * icon column to align under.
 */
export function ListSection({ title, footer, children }: ListSectionProps) {
  const theme = useTheme();
  const rows = Children.toArray(children).filter(isValidElement);

  return (
    <View style={{ gap: theme.spacing.sm }}>
      {title ? (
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
        }}>
        {rows.map((row, index) => (
          <View key={index}>
            {index > 0 ? (
              <View
                style={{
                  marginLeft: LIST_ROW_LEADING_INSET,
                  height: theme.borderWidth.hairline,
                  backgroundColor: theme.colors.separator,
                }}
              />
            ) : null}
            {row}
          </View>
        ))}
      </View>

      {footer ? (
        <Text variant="caption" tone="subtle">
          {footer}
        </Text>
      ) : null}
    </View>
  );
}
