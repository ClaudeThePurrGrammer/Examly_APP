import { router } from 'expo-router';
import { View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { CURRENT_PLAN } from '@/features/paywall/plans';
import { useTheme } from '@/hooks/use-theme';

/** Profilo's door to the paywall: says which plan the student is on and what Pro adds. */
export function PlanCard() {
  const theme = useTheme();
  const onPro = CURRENT_PLAN === 'pro';

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={onPro ? 'Il tuo piano: Examly Pro' : 'Passa a Examly Pro'}
      onPress={() => router.push('/paywall')}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        padding: 16,
        borderRadius: theme.radius.card,
        backgroundColor: theme.colors.card,
        borderWidth: theme.borderWidth.hairline,
        borderColor: theme.colors.border,
      }}>
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 14,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.colors.accentMuted,
        }}>
        {/* The crown: the same Pro mark as the menu's badges and the paywall. */}
        <Icon name="crown" size={20} strokeWidth={1.9} color={theme.colors.accent} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ ...theme.typeV2.rowTitle, color: theme.colors.text }}>
          {onPro ? 'Examly Pro' : 'Passa a Examly Pro'}
        </Text>
        <Text style={{ ...theme.typeV2.footnote, color: theme.colors.textMuted }}>
          {onPro ? 'Il tuo piano' : 'Esami illimitati e più Aurey'}
        </Text>
      </View>
      <Icon name="chevron-right" size={18} strokeWidth={1.9} color={theme.colors.textSubtle} />
    </PressableScale>
  );
}
