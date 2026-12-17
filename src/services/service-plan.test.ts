import { checkServicePlan, toServiceCandidates, type ServicePlanCandidate } from '@/services/service-plan';
import type { Topic } from '@/types';

const candidates: ServicePlanCandidate[] = [
  { id: 'a', title: 'Integrali', masteryPercent: 25, weight: 3, wasSkippedBefore: false },
  { id: 'b', title: 'Serie', masteryPercent: 0, weight: 2, wasSkippedBefore: true },
];
const task = (topicId: string, minutes: number) => ({ topicId, minutes, rationale: 'perché sì' });

describe('checkServicePlan', () => {
  it('keeps a plan that respects every rule, rounding the minutes', () => {
    const plan = checkServicePlan(
      { reply: 'Bastano.', tasks: [task('b', 29.6), task('a', 20)], consideredFactors: ['x'] },
      candidates,
      60,
    );
    expect(plan?.tasks).toEqual([
      { topicId: 'b', minutes: 30, rationale: 'perché sì' },
      { topicId: 'a', minutes: 20, rationale: 'perché sì' },
    ]);
  });

  it.each([
    ['an unknown topic', [task('zzz', 20)]],
    ['a repeated topic', [task('a', 20), task('a', 20)]],
    ['an activity under ten minutes', [task('a', 9)]],
    ['more minutes than available', [task('a', 40), task('b', 30)]],
    ['no activities', []],
  ])('refuses %s', (_label, tasks) => {
    expect(checkServicePlan({ reply: '', tasks, consideredFactors: [] }, candidates, 60)).toBeNull();
  });

  it('refuses more than four activities', () => {
    const many = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ ...candidates[0], id }));
    expect(checkServicePlan({ tasks: many.map((c) => task(c.id, 10)) }, many, 120)).toBeNull();
  });
});

describe('toServiceCandidates', () => {
  it('turns mastery 0–4 into a percentage and marks skipped topics', () => {
    const topic = { id: 'a', title: 'Integrali', mastery: 1, weight: 3 } as Topic;
    expect(toServiceCandidates([topic], new Set(['a']))).toEqual([
      { id: 'a', title: 'Integrali', masteryPercent: 25, weight: 3, wasSkippedBefore: true },
    ]);
  });
});
