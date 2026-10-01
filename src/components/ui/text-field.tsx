import { useState } from 'react';
import { TextInput, View, type TextInputProps, type TextStyle } from 'react-native';

import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

export type TextFieldProps = Omit<TextInputProps, 'style'> & {
  /** Omit for a label-less field, e.g. a chat composer — every other use should still pass one. */
  label?: string;
  hint?: string;
  error?: string | null;
  /** Extra styles merged onto the input itself (e.g. `minHeight` for a multiline area) — never the border/background, those stay the design system's. */
  inputStyle?: TextStyle;
};

export function TextField({ label, hint, error, inputStyle, onFocus, onBlur, ...rest }: TextFieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);

  // A field is a filled shape, not an outlined box: at rest it's the muted
  // wash with no border at all, and the accent ring appears only on focus —
  // so the form reads as a few resting surfaces instead of a stack of
  // rectangles. `error` overrides both, at rest and focused.
  const ringColor = error ? theme.colors.danger : focused ? theme.colors.accent : null;

  return (
    <View style={{ gap: theme.spacing.sm }}>
      {label ? (
        <Text variant="label" tone="muted" style={{ textTransform: 'uppercase' }}>
          {label}
        </Text>
      ) : null}

      <TextInput
        placeholderTextColor={theme.colors.textSubtle}
        selectionColor={theme.colors.accent}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[
          {
            ...theme.typography.body,
            color: theme.colors.text,
            backgroundColor: focused ? theme.colors.card : theme.colors.muted,
            borderWidth: theme.borderWidth.thick,
            // Transparent, not absent: the border is always laid out, so the
            // field doesn't grow by 2pt the moment it takes focus.
            borderColor: ringColor ?? 'transparent',
            borderRadius: theme.radius.base,
            paddingHorizontal: theme.spacing.lg,
            paddingVertical: theme.spacing.md,
          },
          inputStyle,
        ]}
        {...rest}
      />

      {error ? (
        <Text variant="caption" style={{ color: theme.colors.danger }}>
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" tone="subtle">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
