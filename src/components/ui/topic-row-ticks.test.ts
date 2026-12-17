import { masteryToTicks } from '@/components/ui/topic-row-ticks';
import { topicStatus } from '@/services/progress.service';
import type { MasteryLevel } from '@/types';

describe('masteryToTicks', () => {
  it('maps the five stored levels (percent = level / 4) to 0..4 ticks', () => {
    expect([0, 25, 50, 75, 100].map(masteryToTicks)).toEqual([0, 1, 2, 3, 4]);
  });

  it('clamps out-of-range input', () => {
    expect(masteryToTicks(-10)).toBe(0);
    expect(masteryToTicks(250)).toBe(4);
    expect(masteryToTicks(NaN)).toBe(0);
  });

  it('agrees with topicStatus boundaries', () => {
    const levels: MasteryLevel[] = [0, 1, 2, 3, 4];
    for (const level of levels) {
      const ticks = masteryToTicks((level / 4) * 100);
      expect(ticks).toBe(level);
      const { status } = topicStatus(level);
      expect(status).toBe(ticks <= 1 ? 'attenzione' : ticks === 2 ? 'in-corso' : 'consolidato');
    }
  });
});
