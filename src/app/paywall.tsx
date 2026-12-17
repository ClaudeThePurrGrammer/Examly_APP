import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DETAIL_HEADER_TOP_OFFSET } from '@/components/layout/detail-scaffold';
import { Button } from '@/components/ui/button';
import { FadeIn } from '@/components/ui/fade-in';
import { HeroScene } from '@/components/ui/hero';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import {
  COMPARISON,
  MONTHLY_HIGHLIGHTS,
  MONTHLY_PRICE,
  YEARLY_PRICE,
  formatEuro,
  yearlyHighlights,
  yearlyPerMonth,
  yearlySavingPercent,
  type BillingPeriod,
} from '@/features/paywall/plans';
import { useTheme } from '@/hooks/use-theme';

/** Board: the fixed back button sits 9 pt under the status bar, as on every detail page. */
const BACK_TOP_OFFSET = 9;

/**
 * Examly Pro, on the full green scene: the promise, the two plans side by side (the yearly one
 * marked with its saving), one call to action and the Free / Pro comparison under it.
 *
 * There is no billing behind it yet: "Passa a Pro" and "Ripristina acquisti" say so instead of
 * pretending to charge anything, and nothing here claims ratings, downloads or a free trial.
 * When the store is wired in, those two handlers are the only place that changes.
 */
export default function PaywallScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [period, setPeriod] = useState<BillingPeriod>('yearly');
  const [notice, setNotice] = useState<string | null>(null);

  const yearly = period === 'yearly';
  const cta = yearly ? `${formatEuro(YEARLY_PRICE)} l’anno` : `${formatEuro(MONTHLY_PRICE)} al mese`;
  const terms = yearly
    ? `${formatEuro(YEARLY_PRICE)} l’anno, circa ${formatEuro(yearlyPerMonth())} al mese.`
    : `${formatEuro(MONTHLY_PRICE)} al mese.`;

  const choose = (next: BillingPeriod) => {
    setPeriod(next);
    setNotice(null);
  };

  return (
    <HeroScene>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: insets.top + DETAIL_HEADER_TOP_OFFSET - 12,
          paddingHorizontal: theme.spacing.gutter,
          paddingBottom: insets.bottom + 40,
          gap: 28,
        }}>
        {/* Siblings on purpose: FadeIn entrances add up when nested. */}
        <FadeIn style={{ alignItems: 'center', gap: 12 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              height: 28,
              paddingHorizontal: 12,
              borderRadius: theme.radius.pill,
              backgroundColor: theme.hero.glassFill,
              borderWidth: theme.borderWidth.hairline,
              borderColor: theme.hero.glassBorder,
            }}>
            <Icon name="crown" size={14} strokeWidth={2} color={theme.hero.on} />
            <Text style={{ ...theme.typeV2.stepEyebrow, color: theme.hero.on, textTransform: 'uppercase' }}>
              Examly Pro
            </Text>
          </View>
          <Text
            accessibilityRole="header"
            style={{ ...theme.typeV2.stepTitleLarge, color: theme.hero.on, textAlign: 'center' }}>
            Studia senza limiti
          </Text>
          <Text
            style={{
              ...theme.typeV2.lead,
              color: theme.hero.onMuted,
              textAlign: 'center',
              maxWidth: 300,
            }}>
            Più esami, più Aurey e il modello migliore per le domande difficili.
          </Text>
        </FadeIn>

        <FadeIn
          delay={60}
          accessibilityRole="radiogroup"
          accessibilityLabel="Scegli il piano"
          // Room above the cards for the yearly badge, which sits across the card's top edge.
          style={{ flexDirection: 'row', alignItems: 'stretch', gap: 12, paddingTop: 12 }}>
          <PlanCard
            label="Mensile"
            price={formatEuro(MONTHLY_PRICE)}
            lines={MONTHLY_HIGHLIGHTS}
            selected={!yearly}
            onPress={() => choose('monthly')}
          />
          <PlanCard
            label="Annuale"
            price={formatEuro(yearlyPerMonth())}
            was={formatEuro(MONTHLY_PRICE)}
            badge={`Risparmi ${yearlySavingPercent()}%`}
            lines={yearlyHighlights()}
            selected={yearly}
            onPress={() => choose('yearly')}
          />
        </FadeIn>

        <FadeIn delay={120} style={{ gap: 12 }}>
          <Button
            size="large"
            variant="onHero"
            shadow="scene"
            label={`Passa a Pro · ${cta}`}
            onPress={() =>
              setNotice(
                'Gli acquisti non sono ancora attivi. Per ora Examly resta gratuito: ti avviserò qui.',
              )
            }
          />
          <Text
            accessibilityRole={notice ? 'alert' : undefined}
            style={{ ...theme.typeV2.footnote, color: theme.hero.onMuted, textAlign: 'center' }}>
            {notice ?? terms}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              setNotice('Non ci sono acquisti da ripristinare: gli acquisti non sono ancora attivi.')
            }
            style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ ...theme.typeV2.button, fontSize: 15, color: theme.hero.on }}>
              Ripristina acquisti
            </Text>
          </Pressable>
        </FadeIn>

        <FadeIn delay={160} style={{ gap: 10 }}>
          <Text
            accessibilityRole="header"
            style={{
              ...theme.typeV2.sectionLabel,
              fontFamily: theme.fontFamily.semibold,
              letterSpacing: 0.88,
              textTransform: 'uppercase',
              color: theme.hero.onMuted,
              paddingLeft: 4,
            }}>
            Free e Pro a confronto
          </Text>
          <View
            style={{
              borderRadius: theme.radius.card,
              backgroundColor: theme.hero.glassFill,
              borderWidth: theme.borderWidth.hairline,
              borderColor: theme.hero.glassBorder,
              overflow: 'hidden',
            }}>
            <ComparisonLine label="" free="Free" pro="Pro" header />
            {COMPARISON.map((row) => (
              <ComparisonLine key={row.label} label={row.label} free={row.free} pro={row.pro} divider />
            ))}
          </View>
        </FadeIn>
      </ScrollView>

      <View
        pointerEvents="box-none"
        style={{ position: 'absolute', top: insets.top + BACK_TOP_OFFSET, left: theme.spacing.gutter }}>
        <IconButton icon="chevron-left" label="Indietro" tone="glass" onPress={() => router.back()} />
      </View>
    </HeroScene>
  );
}

/**
 * One plan, as a glass card on the scene. The chosen one gets the white edge and a stronger
 * wash; `was` is the monthly price the yearly card is compared with, struck through.
 */
function PlanCard({
  label,
  price,
  was,
  badge,
  lines,
  selected,
  onPress,
}: {
  label: string;
  price: string;
  was?: string;
  badge?: string;
  lines: readonly string[];
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();

  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityLabel={`${label}, ${price} al mese${badge ? `, ${badge.toLowerCase()}` : ''}`}
      accessibilityState={{ selected, checked: selected }}
      haptic="selection"
      onPress={onPress}
      containerStyle={{ flex: 1 }}
      style={{
        flex: 1,
        borderRadius: theme.radius.card,
        borderWidth: selected ? theme.borderWidth.thick : theme.borderWidth.hairline,
        borderColor: selected ? theme.hero.on : theme.hero.glassBorder,
        backgroundColor: selected ? theme.hero.badgeFill : theme.hero.glassFill,
        // The 2 pt edge of the chosen card is drawn inside it: the padding gives it back, so the
        // content does not shift when the choice changes.
        paddingTop: (badge ? 24 : 18) - (selected ? 1 : 0),
        paddingBottom: 16 - (selected ? 1 : 0),
        paddingHorizontal: 14 - (selected ? 1 : 0),
        gap: 14,
      }}>
      <View style={{ alignItems: 'center', gap: 2 }}>
        <Text style={{ ...theme.typeV2.stepEyebrow, color: theme.hero.onMuted, textTransform: 'uppercase' }}>
          {label}
        </Text>
        {/* Same height in both cards, so the two prices sit on one line. */}
        <Text
          style={{
            ...theme.typeV2.footnote,
            color: theme.hero.onMuted,
            textDecorationLine: 'line-through',
            opacity: was ? 1 : 0,
          }}>
          {was ?? ' '}
        </Text>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={{ ...theme.typeV2.heroDays, color: theme.hero.on, fontVariant: ['tabular-nums'] }}>
          {price}
        </Text>
        <Text style={{ ...theme.typeV2.meta, color: theme.hero.onMuted }}>al mese</Text>
      </View>

      <View style={{ height: theme.borderWidth.hairline, backgroundColor: theme.hero.divider }} />

      <View style={{ gap: 10 }}>
        {lines.map((line) => (
          <View key={line} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
            <View
              style={{
                width: 18,
                height: 18,
                marginTop: 1,
                borderRadius: theme.radius.pill,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: theme.hero.button,
              }}>
              <Icon name="check" size={12} strokeWidth={2.6} color={theme.hero.onButton} />
            </View>
            <Text style={{ ...theme.typeV2.footnote, color: theme.hero.on, flex: 1 }}>{line}</Text>
          </View>
        ))}
      </View>

      {badge ? (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', top: -12, left: 0, right: 0, alignItems: 'center' }}>
          <View
            style={{
              height: 24,
              paddingHorizontal: 10,
              borderRadius: theme.radius.pill,
              justifyContent: 'center',
              backgroundColor: theme.hero.button,
            }}>
            <Text
              style={{
                ...theme.typeV2.micro,
                letterSpacing: 0.4,
                textTransform: 'uppercase',
                color: theme.hero.onButton,
              }}>
              {badge}
            </Text>
          </View>
        </View>
      ) : null}
    </PressableScale>
  );
}

function ComparisonLine({
  label,
  free,
  pro,
  header = false,
  divider = false,
}: {
  label: string;
  free: string;
  pro: string;
  header?: boolean;
  divider?: boolean;
}) {
  const theme = useTheme();
  const cell = header
    ? { ...theme.typeV2.sectionLabel, color: theme.hero.onMuted, textTransform: 'uppercase' as const }
    : { ...theme.typeV2.footnote, color: theme.hero.onMuted };

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 13,
        paddingHorizontal: 16,
        borderTopWidth: divider ? theme.borderWidth.hairline : 0,
        borderTopColor: theme.hero.divider,
      }}>
      <Text style={{ ...theme.typeV2.footnote, flex: 1.5, color: theme.hero.on }}>{label}</Text>
      <Text style={{ ...cell, flex: 1, textAlign: 'center' }}>{free}</Text>
      <Text
        style={{
          ...cell,
          flex: 1,
          textAlign: 'center',
          color: theme.hero.on,
          fontFamily: header ? cell.fontFamily : theme.fontFamily.semibold,
        }}>
        {pro}
      </Text>
    </View>
  );
}
