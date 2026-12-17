import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AureyMark } from '@/components/ui/aurey-mark';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { FadeIn } from '@/components/ui/fade-in';
import { GradientFill, HeroScene } from '@/components/ui/hero';
import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useCountUp } from '@/components/ui/use-count-up';
import { masteryDelta, SESSION_NO_RATING } from '@/constants/copy';
import { AureyMarkdown } from '@/features/aurey/aurey-markdown';
import { useTheme } from '@/hooks/use-theme';

function GlassBadge({ icon }: { icon: IconName }) {
  const theme = useTheme();
  return (
    <View
      style={{
        width: 64,
        height: 64,
        borderRadius: theme.radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.hero.glassFill,
        borderWidth: theme.borderWidth.hairline,
        borderColor: theme.hero.glassBorder,
        boxShadow: theme.hero.glassHighlight,
      }}>
      <Icon name={icon} size={30} strokeWidth={1.9} color={theme.hero.on} />
    </View>
  );
}

/**
 * Green header with rounded bottom corners. Own copy of `HeroHeader` because
 * the summary uses `radius.heroScene` (36) where the detail pages use 32.
 */
function SceneHeader({ radius, children }: { radius: number; children: ReactNode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const corners = { borderBottomLeftRadius: radius, borderBottomRightRadius: radius };
  return (
    <View style={[corners, { boxShadow: theme.elevation.hero }]}>
      <View
        style={[
          corners,
          {
            overflow: 'hidden',
            alignItems: 'center',
            gap: theme.spacing.sm,
            paddingTop: insets.top + theme.spacing.xl,
            paddingBottom: theme.spacing.xl + theme.spacing.sm,
            paddingHorizontal: theme.spacing.xl,
          },
        ]}>
        <GradientFill gradient={theme.hero.scene} />
        {children}
      </View>
    </View>
  );
}

const RATINGS = [1, 2, 3, 4, 5] as const;

export type SessionRatingProps = {
  title: string;
  courseLabel: string;
  closingMessage: string | null;
  rating: 1 | 2 | 3 | 4 | 5 | null;
  /** Already completed elsewhere: the confidence question is not asked again. */
  alreadyDone: boolean;
  onRate: (value: 1 | 2 | 3 | 4 | 5) => void;
  onOpenTopic?: () => void;
  onFinish: () => void;
};

/** "Sessione completata": green header, Aurey's closing note, the optional 1-5 rating. */
export function SessionRating({
  title,
  courseLabel,
  closingMessage,
  rating,
  alreadyDone,
  onRate,
  onOpenTopic,
  onFinish,
}: SessionRatingProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        bounces={false}>
        <FadeIn duration={theme.motion.duration.rise}>
          <SceneHeader radius={theme.radius.hero}>
            <GlassBadge icon="check" />
            <Text style={{ ...theme.typeV2.sceneTitle, color: theme.hero.on, textAlign: 'center' }}>
              Sessione completata
            </Text>
            <Text style={{ ...theme.typeV2.body, color: theme.hero.onMuted, textAlign: 'center' }}>
              {title} · {courseLabel}
            </Text>
            {onOpenTopic ? (
              <Text
                onPress={onOpenTopic}
                accessibilityRole="button"
                style={{ ...theme.typeV2.eyebrow, color: theme.hero.on, paddingVertical: theme.spacing.xs }}>
                Vedi argomento
              </Text>
            ) : null}
          </SceneHeader>
        </FadeIn>

        <FadeIn
          delay={120}
          style={{
            flex: 1,
            padding: theme.spacing.xl,
            paddingBottom: theme.spacing.xl + insets.bottom,
            gap: theme.spacing.xl,
          }}>
          {closingMessage ? (
            <View
              style={{
                gap: theme.spacing.sm,
                padding: theme.spacing.lg,
                borderRadius: theme.radius.card,
                borderWidth: theme.borderWidth.hairline,
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.card,
              }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
                <AureyMark size={18} />
                <Text variant="bodyMedium">Aurey</Text>
              </View>
              <AureyMarkdown content={closingMessage} />
            </View>
          ) : null}

          {alreadyDone ? null : (
            <View style={{ gap: theme.spacing.md }}>
              <Text
                style={{ ...theme.typeV2.sectionLabel, color: theme.colors.textMuted, textAlign: 'center' }}>
                QUANTO TI SENTI SICURO? (FACOLTATIVO)
              </Text>
              <View style={{ flexDirection: 'row', justifyContent: 'center', gap: theme.spacing.sm }}>
                {RATINGS.map((value) => (
                  <Chip
                    key={value}
                    label={String(value)}
                    selected={rating === value}
                    onPress={() => onRate(value)}
                  />
                ))}
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ ...theme.typeV2.meta, color: theme.colors.textSubtle }}>
                  Per niente sicuro
                </Text>
                <Text style={{ ...theme.typeV2.meta, color: theme.colors.textSubtle }}>Molto sicuro</Text>
              </View>
            </View>
          )}

          <View style={{ flex: 1, justifyContent: 'flex-end' }}>
            <Button label="Fatto" onPress={onFinish} />
          </View>
        </FadeIn>
      </ScrollView>
    </View>
  );
}

export type SessionRecapProps = {
  formattedMinutes: string;
  topicTitle: string | null;
  masteryBefore: number;
  masteryAfter: number;
  rated: boolean;
  onDone: () => void;
  onQuiz?: () => void;
};

/**
 * "Ottimo ripasso": the padronanza counts from the old value to the new one
 * (800 ms, once) so the change is what you see. The count starts only when this
 * component mounts, i.e. when the rating view is left.
 */
export function SessionRecap({
  formattedMinutes,
  topicTitle,
  masteryBefore,
  masteryAfter,
  rated,
  onDone,
  onQuiz,
}: SessionRecapProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const shown = useCountUp(masteryBefore, masteryAfter, 800, 350);
  const delta = masteryAfter - masteryBefore;

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        bounces={false}>
        <FadeIn>
          <SceneHeader radius={theme.radius.heroScene}>
            <Text style={{ ...theme.typeV2.sceneTitle, color: theme.hero.on, textAlign: 'center' }}>
              Ottimo ripasso
            </Text>
            {topicTitle ? (
              <Text style={{ ...theme.typeV2.body, color: theme.hero.onMuted, textAlign: 'center' }}>
                Hai ripassato {topicTitle}.
              </Text>
            ) : null}
            <Text
              style={{
                ...theme.typeV2.bigStat,
                color: theme.hero.on,
                marginTop: theme.spacing.md,
                fontVariant: ['tabular-nums'],
              }}>
              {shown}%
            </Text>
            <Text style={{ ...theme.typeV2.metaLabel, color: theme.hero.onMuted }}>padronanza</Text>
          </SceneHeader>
        </FadeIn>

        <FadeIn
          delay={120}
          style={{
            flex: 1,
            padding: theme.spacing.xl,
            paddingBottom: theme.spacing.xl + insets.bottom,
            gap: theme.spacing.xl,
          }}>
          <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
            <StatTile label="Di studio oggi" value={formattedMinutes} />
            <StatTile label="Variazione" value={`${delta > 0 ? '+' : ''}${delta}%`} accent={delta > 0} />
          </View>
          <Text style={{ ...theme.typeV2.body, color: theme.colors.textMuted, textAlign: 'center' }}>
            {rated ? masteryDelta(masteryBefore, masteryAfter) : SESSION_NO_RATING}
          </Text>

          <View style={{ flex: 1, justifyContent: 'flex-end', gap: theme.spacing.md }}>
            {onQuiz ? <Button label="Fai il quiz" icon="check" variant="secondary" onPress={onQuiz} /> : null}
            <Button label="Fatto" onPress={onDone} />
          </View>
        </FadeIn>
      </ScrollView>
    </View>
  );
}

function StatTile({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  const theme = useTheme();
  return (
    <View
      style={{
        flex: 1,
        gap: 2,
        padding: theme.spacing.lg,
        borderRadius: theme.radius.card,
        borderWidth: theme.borderWidth.hairline,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.card,
        boxShadow: theme.elevation.card,
      }}>
      <Text style={{ ...theme.typeV2.metaLabel, color: theme.colors.textMuted }}>{label}</Text>
      <Text style={{ ...theme.typeV2.metric, color: accent ? theme.colors.accent : theme.colors.text }}>
        {value}
      </Text>
    </View>
  );
}

export type SessionMovedProps = {
  title: string;
  /** Display string of the new date. */
  movedTo: string;
  onOk: () => void;
  onEdit: () => void;
};

/** "Piano aggiornato" after skipping: the green scene with a before/after pair. */
export function SessionMoved({ title, movedTo, onOk, onEdit }: SessionMovedProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <HeroScene
      style={{ paddingTop: insets.top + theme.spacing.xl, paddingBottom: insets.bottom + theme.spacing.xl }}>
      <FadeIn
        style={{
          flex: 1,
          paddingHorizontal: theme.spacing.xl,
          justifyContent: 'center',
          gap: theme.spacing.lg,
        }}>
        <View style={{ alignItems: 'center', gap: theme.spacing.sm }}>
          <GlassBadge icon="plan" />
          <Text style={{ ...theme.typeV2.sceneTitle, color: theme.hero.on, textAlign: 'center' }}>
            Piano aggiornato
          </Text>
          <Text style={{ ...theme.typeV2.body, color: theme.hero.onMuted, textAlign: 'center' }}>
            La sessione saltata è stata spostata al prossimo momento utile.
          </Text>
        </View>

        <View
          style={{
            padding: theme.spacing.lg,
            gap: theme.spacing.md,
            borderRadius: theme.radius.lg,
            backgroundColor: theme.hero.glassFill,
            borderWidth: theme.borderWidth.hairline,
            borderColor: theme.hero.glassBorder,
            boxShadow: theme.hero.glassHighlight,
          }}>
          <Text numberOfLines={2} style={{ ...theme.typeV2.rowTitle, color: theme.hero.on }}>
            {title}
          </Text>
          <Row label="Prima" value="Saltata" />
          <Row label="Ora" value={movedTo} />
        </View>
      </FadeIn>

      <View style={{ paddingHorizontal: theme.spacing.xl, gap: theme.spacing.md }}>
        <Button variant="onHero" label="Va bene" onPress={onOk} />
        <Button variant="onHeroGhost" label="Modifica piano" onPress={onEdit} />
      </View>
    </HeroScene>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: theme.spacing.md }}>
      <Text style={{ ...theme.typeV2.body, color: theme.hero.onMuted }}>{label}</Text>
      <Text style={{ ...theme.typeV2.rowTitle, color: theme.hero.on, flexShrink: 1, textAlign: 'right' }}>
        {value}
      </Text>
    </View>
  );
}
