import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

/** The card of the «AI gratuita» screen. */
export function AIPanel({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <View
      style={{
        gap: 8,
        padding: 16,
        borderRadius: theme.radius.card,
        backgroundColor: theme.colors.card,
        borderWidth: theme.borderWidth.hairline,
        borderColor: theme.colors.border,
      }}>
      {children}
    </View>
  );
}
