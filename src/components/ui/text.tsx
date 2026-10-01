import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import type { Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type TextVariant = keyof typeof Typography;
export type TextTone = 'default' | 'muted' | 'subtle' | 'accent' | 'onAccent';

export type TextProps = RNTextProps & {
  variant?: TextVariant;
  tone?: TextTone;
};

/** Every string in the app goes through here, so nothing falls off the type scale. */
export function Text({ variant = 'body', tone = 'default', style, ...rest }: TextProps) {
  const theme = useTheme();

  const color = {
    default: theme.colors.text,
    muted: theme.colors.textMuted,
    subtle: theme.colors.textSubtle,
    accent: theme.colors.accent,
    onAccent: theme.colors.onAccent,
  }[tone];

  return <RNText style={[theme.typography[variant], { color }, style]} {...rest} />;
}
