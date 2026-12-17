import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { AureyMark } from '@/components/ui/aurey-mark';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import {
  buildAureyActionEditRoute,
  executeAureyAction,
  resolveAureyAction,
  type AureyActionResolution,
} from '@/features/aurey/aurey-actions';
import { logAureyAction } from '@/features/aurey/aurey-action-log';
import { AUREY_APP_ROUTES, isAureyRouteKey } from '@/features/aurey/aurey-app-routes';
import type { AureyActionArgs, AureySuggestedRoute } from '@/features/aurey/aurey.types';
import { useTheme } from '@/hooks/use-theme';

/**
 * Item 2's "azione proposta" card — what Aurey's reply renders when the
 * model called one of her write-action tools. Resolves the model's
 * human-readable proposal against real local data first (never trusting it
 * blindly), then shows exactly one of three states: a resolved proposal
 * with "Conferma"/"Modifica", an explanation of why it couldn't be matched
 * (no buttons — nothing to confirm), or the executed result. Confirming
 * calls the same services any other screen would; "Modifica" opens the
 * real, pre-filled form sheet instead.
 */
export function AureyActionCard({ args }: { args: AureyActionArgs }) {
  const theme = useTheme();
  const [resolution, setResolution] = useState<AureyActionResolution | 'resolving' | null>('resolving');
  const [state, setState] = useState<'idle' | 'confirming' | 'done' | 'error'>('idle');
  const [resultSummary, setResultSummary] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    resolveAureyAction(args).then((result) => {
      if (!cancelled) setResolution(result);
    });
    return () => {
      cancelled = true;
    };
    // args identity is stable for the lifetime of one message.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (resolution === 'resolving') {
    return (
      <View style={cardStyle(theme)}>
        <ActivityIndicator size="small" color={theme.colors.textMuted} />
      </View>
    );
  }
  if (!resolution) return null;

  if (resolution.status === 'unresolved') {
    return (
      <View style={cardStyle(theme)}>
        <View style={{ flexDirection: 'row', gap: theme.spacing.sm, alignItems: 'flex-start' }}>
          <AureyMark size={18} color={theme.colors.textMuted} />
          <Text variant="body" tone="muted" style={{ flex: 1 }}>
            {resolution.reason}
          </Text>
        </View>
      </View>
    );
  }

  const { action, summary } = resolution;

  if (state === 'done') {
    return (
      <View style={cardStyle(theme)}>
        <View style={{ flexDirection: 'row', gap: theme.spacing.md, alignItems: 'center' }}>
          <DoneBadge />
          <Text style={{ ...theme.typeV2.body, lineHeight: 21, flex: 1 }}>{resultSummary}</Text>
        </View>
      </View>
    );
  }

  const handleConfirm = async () => {
    setState('confirming');
    try {
      const result = await executeAureyAction(action);
      await logAureyAction(action.type, result);
      setResultSummary(result.summary);
      setState('done');
    } catch {
      setState('error');
    }
  };

  const handleEdit = () => {
    const route = buildAureyActionEditRoute(action);
    router.push(route as never);
  };

  const confirming = state === 'confirming';

  return (
    <View style={cardStyle(theme)}>
      <Text
        style={{
          ...theme.typeV2.stepEyebrow,
          // The board tracks this eyebrow 0.08em; `stepEyebrow` is the onboarding's 0.1em.
          letterSpacing: 0.88,
          color: theme.colors.accent,
          textTransform: 'uppercase',
        }}>
        Azione proposta
      </Text>
      <Text style={theme.typeV2.body}>{summary}</Text>
      {state === 'error' ? (
        <Text variant="caption" style={{ color: theme.colors.danger }}>
          Non sono riuscita a completare l'azione. Riprova.
        </Text>
      ) : null}
      {/* Local pills, not `Button`: the board's are 46 high with a 15 pt label, `Button` is 52 / 16. */}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Conferma"
            onPress={handleConfirm}
            disabled={confirming}
            style={{
              height: 46,
              borderRadius: theme.radius.pill,
              backgroundColor: theme.colors.accentFill,
              boxShadow: theme.elevation.primary,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: confirming ? 0.6 : 1,
            }}>
            <Text style={{ ...theme.typeV2.button, fontSize: 15, color: theme.colors.onAccentFill }}>
              {confirming ? 'Conferma…' : 'Conferma'}
            </Text>
          </PressableScale>
        </View>
        <View style={{ flex: 1 }}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Modifica"
            onPress={handleEdit}
            disabled={confirming}
            style={{
              height: 46,
              borderRadius: theme.radius.pill,
              backgroundColor: theme.colors.card,
              borderWidth: theme.borderWidth.hairline,
              borderColor: theme.colors.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text style={{ ...theme.typeV2.button, fontSize: 15, color: theme.colors.text }}>Modifica</Text>
          </PressableScale>
        </View>
      </View>
    </View>
  );
}

/** Item 1's route suggestion — a single pill that deep-links to the screen Aurey pointed at. */
export function AureySuggestedRouteButton({ suggestedRoute }: { suggestedRoute: AureySuggestedRoute }) {
  const theme = useTheme();
  if (!isAureyRouteKey(suggestedRoute.routeKey)) return null;
  const route = AUREY_APP_ROUTES[suggestedRoute.routeKey];

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={route.label}
      onPress={() => router.push(route.href)}
      style={{
        alignSelf: 'flex-start',
        marginTop: theme.spacing.xs,
        // The board: 40 high, 14/600, white with a hairline, 6 between label and chevron.
        height: 40,
        paddingHorizontal: theme.spacing.lg,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        borderRadius: theme.radius.pill,
        borderWidth: theme.borderWidth.hairline,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.card,
      }}>
      <Text style={{ ...theme.typeV2.button, fontSize: 14, color: theme.colors.text }}>{route.label}</Text>
      <Icon name="chevron-right" size={16} strokeWidth={2.2} color={theme.colors.text} />
    </PressableScale>
  );
}

/** The 32 pt accent disc with the check; pops (0.9 to 1, 460 ms) once on mount, a plain fade under reduced motion. */
function DoneBadge() {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(1, {
      duration: reducedMotion ? theme.motion.duration.reduced : 460,
      easing: theme.motion.easing.out,
    });
    // Mount-only, like SceneState's PopIcon.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const style = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: reducedMotion ? 1 : 0.9 + 0.1 * progress.value }],
  }));

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          width: 32,
          height: 32,
          borderRadius: theme.radius.pill,
          backgroundColor: theme.colors.accentFill,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}>
      <Icon name="check" size={18} strokeWidth={2.6} color={theme.colors.onAccentFill} />
    </Animated.View>
  );
}

function cardStyle(theme: ReturnType<typeof useTheme>) {
  return {
    marginTop: theme.spacing.xs,
    gap: theme.spacing.md,
    backgroundColor: theme.colors.card,
    borderWidth: theme.borderWidth.hairline,
    borderColor: theme.colors.border,
    // The board's action card is 20 (radius.card), a step above `radius.md`'s 16.
    borderRadius: theme.radius.card,
    boxShadow: theme.elevation.card,
    padding: theme.spacing.lg,
  } as const;
}
