import { ProgressRing } from '@/components/ui/progress-ring';
import { Text } from '@/components/ui/text';

export type TimerProps = {
  totalSeconds: number;
  remainingSeconds: number;
  size?: number;
};

function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Purely presentational countdown — a clean ring, no controls of its own.
 * Built on ProgressRing rather than a second SVG ring, so the two stay
 * visually identical. Pairing with `useCountdown` gives the ticking state.
 */
export function Timer({ totalSeconds, remainingSeconds, size = 220 }: TimerProps) {
  const elapsed = totalSeconds > 0 ? 1 - remainingSeconds / totalSeconds : 0;
  const done = remainingSeconds <= 0;

  return (
    <ProgressRing
      value={elapsed}
      size={size}
      strokeWidth={12}
      label={
        <Text variant="display" tone={done ? 'muted' : 'default'}>
          {formatClock(remainingSeconds)}
        </Text>
      }
    />
  );
}
