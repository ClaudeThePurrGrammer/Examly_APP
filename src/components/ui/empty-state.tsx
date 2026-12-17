import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Button } from '@/components/ui/button';
import { type IconName } from '@/components/ui/icon';
import {
  LOGO_ASPECT_RATIO,
  LOGO_FRAME,
  LOGO_PAGES,
  LOGO_SPINE,
  LOGO_STROKE,
  LOGO_VIEWBOX,
} from '@/components/ui/logo';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

export type EmptyStateProps = {
  title: string;
  /** What happens *after* the action — an empty screen should read as a next step. */
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Icon for the action button — `plus` by default; `chevron-left` for a "torna indietro". */
  actionIcon?: IconName;
  /**
   * Tighter version for an empty section *inside* a screen that already has
   * content (a day with no events, a topic with no sessions yet). The full
   * size is for a screen that is empty as a whole.
   */
  compact?: boolean;
  /** Replaces the book from the logo, for an empty state that means something else (a free day). */
  mark?: ReactNode;
};

/**
 * The open book from the Examly mark, drawn as an outline: frame, spine and
 * the page curves fanning out, stroked in the accent at low opacity. It is
 * the real geometry from `logo.tsx` (imported, not redrawn, not a PNG), so
 * the empty state is unmistakably this app rather than a generic grey
 * placeholder icon.
 */
function EmptyMark({ size }: { size: number }) {
  const theme = useTheme();

  return (
    <Svg width={size * LOGO_ASPECT_RATIO} height={size} viewBox={LOGO_VIEWBOX} opacity={0.5}>
      <Path
        d={LOGO_FRAME}
        fill="none"
        stroke={theme.colors.accent}
        strokeWidth={LOGO_STROKE}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <Path
        d={LOGO_SPINE}
        fill="none"
        stroke={theme.colors.accent}
        strokeWidth={LOGO_STROKE}
        strokeLinecap="round"
      />
      {LOGO_PAGES.map((d) => (
        <Path
          key={d}
          d={d}
          fill="none"
          stroke={theme.colors.accent}
          strokeWidth={LOGO_STROKE}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={0.55}
        />
      ))}
    </Svg>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  actionIcon = 'plus',
  compact = false,
  mark,
}: EmptyStateProps) {
  const theme = useTheme();

  return (
    <View
      style={{
        alignItems: 'center',
        gap: compact ? theme.spacing.md : theme.spacing.lg,
        paddingVertical: compact ? theme.spacing.lg : theme.spacing['3xl'],
        paddingHorizontal: compact ? 0 : theme.spacing.xl,
      }}>
      {mark ?? <EmptyMark size={compact ? 44 : 76} />}

      <View style={{ gap: theme.spacing.xs, alignItems: 'center' }}>
        <Text variant={compact ? 'bodyMedium' : 'heading'} style={{ textAlign: 'center' }}>
          {title}
        </Text>
        <Text variant={compact ? 'caption' : 'body'} tone="muted" style={{ textAlign: 'center' }}>
          {description}
        </Text>
      </View>

      {actionLabel && onAction ? (
        <Button
          label={actionLabel}
          icon={actionIcon}
          variant={compact ? 'secondary' : 'primary'}
          onPress={onAction}
        />
      ) : null}
    </View>
  );
}
