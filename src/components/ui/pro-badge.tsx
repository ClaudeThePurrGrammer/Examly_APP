import { View } from 'react-native';

import { GradientFill } from '@/components/ui/hero';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

export type ProBadgeProps = {
  /** `onHero`: the white pill for a green surface (the paywall's annual card, the Pro banner). */
  tone?: 'default' | 'onHero';
  /** Replaces "PRO", e.g. the paywall's saving. The crown stays. */
  label?: string;
};

/**
 * The mark of an Examly Pro feature: a small pill with the crown and "PRO". Green on purpose, in the
 * colours of the Pro scene, so the badge, the menu's banner and the paywall read as one thing. It is
 * decorative: the row that carries it says "funzione Pro" in its own accessibility label.
 */
export function ProBadge({ tone = 'default', label = 'PRO' }: ProBadgeProps) {
  const theme = useTheme();
  const onHero = tone === 'onHero';
  const ink = onHero ? theme.hero.onButton : theme.hero.on;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        height: 20,
        paddingHorizontal: 7,
        borderRadius: theme.radius.pill,
        overflow: 'hidden',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        backgroundColor: onHero ? theme.hero.button : undefined,
      }}>
      {onHero ? null : <GradientFill gradient={theme.hero.tile} />}
      <Icon name="crown" size={11} strokeWidth={2.2} color={ink} />
      <Text style={{ ...theme.typeV2.micro, letterSpacing: 0.4, color: ink }}>{label}</Text>
    </View>
  );
}
