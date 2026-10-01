import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { AureyMark } from '@/components/ui/aurey-mark';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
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
        <View style={{ flexDirection: 'row', gap: theme.spacing.sm, alignItems: 'flex-start' }}>
          <Icon name="check" size={18} color={theme.colors.success} />
          <Text variant="body" style={{ flex: 1 }}>
            {resultSummary}
          </Text>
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

  return (
    <View style={cardStyle(theme)}>
      <Text variant="body">{summary}</Text>
      {state === 'error' ? (
        <Text variant="caption" style={{ color: theme.colors.danger }}>
          Non sono riuscita a completare l'azione. Riprova.
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Button
            label={state === 'confirming' ? 'Conferma…' : 'Conferma'}
            onPress={handleConfirm}
            disabled={state === 'confirming'}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Modifica" variant="secondary" onPress={handleEdit} disabled={state === 'confirming'} />
        </View>
      </View>
    </View>
  );
}

/** Item 1's route suggestion — a single button that deep-links to the screen Aurey pointed at. */
export function AureySuggestedRouteButton({ suggestedRoute }: { suggestedRoute: AureySuggestedRoute }) {
  const theme = useTheme();
  if (!isAureyRouteKey(suggestedRoute.routeKey)) return null;
  const route = AUREY_APP_ROUTES[suggestedRoute.routeKey];

  return (
    <View style={{ marginTop: theme.spacing.xs, alignSelf: 'flex-start' }}>
      <Button label={route.label} icon="chevron-right" variant="secondary" onPress={() => router.push(route.href)} />
    </View>
  );
}

function cardStyle(theme: ReturnType<typeof useTheme>) {
  return {
    marginTop: theme.spacing.xs,
    gap: theme.spacing.md,
    backgroundColor: theme.colors.card,
    borderWidth: theme.borderWidth.hairline,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: theme.spacing.lg,
  } as const;
}
