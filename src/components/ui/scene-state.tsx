import { router } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { FadeIn } from '@/components/ui/fade-in';
import { HeroScene } from '@/components/ui/hero';
import { Icon, type IconName } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

export type SceneStateProps = (
  | { kind: 'error'; onRetry: () => void }
  /** `subject` names what's missing: "Esame", "Argomento", "Sessione". `feminine` agrees the adjective ("trovata"). */
  | { kind: 'notFound'; subject: string; feminine?: boolean }
  | {
      kind: 'empty';
      icon: IconName;
      title: string;
      description: string;
      actionLabel: string;
      onAction: () => void;
    }
) & {
  /** Full-screen modals (Quiz) leave with a cross, not a back arrow. */
  closeIcon?: boolean;
  /**
   * Tab variant (HomeErrore, EsamiErrore): the page title stays visible at the
   * top, so the failure reads as "this tab broke" rather than a new screen.
   */
  title?: string;
  /** Small line above `title` (Home's date); a blank one is kept so the title sits at the board's height. */
  eyebrow?: string;
  /** Tabs have nothing to go back to. */
  hideBack?: boolean;
  /** Bottom space under the copy; tabs pass the tab bar + Aurey clearance (board: 140). */
  bottomInset?: number;
};

/**
 * Full-page error / not-found / empty state on the green scene (EsameErrore,
 * EsameNonTrovato). The copy sits in the middle of the screen on purpose: the
 * top of the scene is its lightest part, where even full white drops under
 * 4.5:1 (DESIGN-SPEC §1.5). `ErrorState` stays for failures inside a tab.
 */
export function SceneState(props: SceneStateProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const content =
    props.kind === 'error'
      ? {
          icon: 'close' as IconName,
          title: 'Qualcosa non ha funzionato',
          description: 'Riprova: i tuoi dati restano al sicuro su questo dispositivo.',
          actionLabel: 'Riprova',
          onAction: props.onRetry,
        }
      : props.kind === 'notFound'
        ? {
            icon: 'search' as IconName,
            title: `${props.subject} non ${props.feminine ? 'trovata' : 'trovato'}`,
            description: `Potrebbe essere ${props.feminine ? 'stata rimossa' : 'stato rimosso'}.`,
            actionLabel: 'Torna indietro',
            onAction: () => router.back(),
          }
        : props;

  return (
    <HeroScene style={{ paddingTop: insets.top + 9 }}>
      {props.hideBack ? null : (
        <View style={{ paddingHorizontal: 20, paddingBottom: 12, flexDirection: 'row' }}>
          <IconButton
            icon={props.closeIcon ? 'close' : 'chevron-left'}
            label={props.closeIcon ? 'Chiudi' : 'Indietro'}
            tone="glass"
            onPress={() => router.back()}
          />
        </View>
      )}
      {/* Siblings, never nested: FadeIn entrances add up (CLAUDE.md). The board's
          `rise` runs title first, copy 60 ms later. */}
      {props.title ? (
        <FadeIn style={{ paddingHorizontal: 24, paddingBottom: 14, gap: 2 }}>
          {/* `on`, not `onMuted`: the scene's top vertex is its lightest part and
              onMuted measured 4.22:1 there. */}
          <Text style={{ ...theme.typeV2.eyebrow, color: theme.hero.on }}>{props.eyebrow ?? ' '}</Text>
          <Text accessibilityRole="header" style={{ ...theme.typeV2.pageTitle, color: theme.hero.on }}>
            {props.title}
          </Text>
        </FadeIn>
      ) : null}
      <FadeIn
        delay={60}
        accessibilityRole="alert"
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
          paddingHorizontal: 40,
          paddingBottom: props.bottomInset ?? 120,
        }}>
        <PopIcon name={content.icon} />
        <Text style={{ ...theme.typeV2.sceneTitle, color: theme.hero.on, textAlign: 'center' }}>
          {content.title}
        </Text>
        <Text style={{ ...theme.typeV2.body, color: theme.hero.onMuted, textAlign: 'center', maxWidth: 290 }}>
          {content.description}
        </Text>
        <View style={{ marginTop: 18 }}>
          <Button
            variant="onHero"
            label={content.actionLabel}
            shadow="scene"
            contentInset={28}
            onPress={content.onAction}
          />
        </View>
      </FadeIn>
    </HeroScene>
  );
}

/** The 76 pt glass circle. Its `pop` runs once, on mount of this component. */
function PopIcon({ name }: { name: IconName }) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = reducedMotion
      ? withTiming(1, { duration: theme.motion.duration.reduced, easing: Easing.linear })
      : withDelay(
          120,
          withTiming(1, { duration: theme.motion.duration.sheet, easing: theme.motion.easing.press }),
        );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const style = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: reducedMotion ? 1 : 0.9 + progress.value * 0.1 }],
  }));

  return (
    <Animated.View
      style={[
        {
          width: 76,
          height: 76,
          marginBottom: 10,
          borderRadius: theme.radius.pill,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.hero.glassFill,
          borderWidth: theme.borderWidth.hairline,
          borderColor: theme.hero.glassBorder,
          boxShadow: theme.hero.glassHighlight,
        },
        style,
      ]}>
      <Icon name={name} size={34} strokeWidth={1.9} color={theme.hero.on} />
    </Animated.View>
  );
}
