import {
  buildContextualChips,
  buildOpeningPrompts,
  isAureyHidden,
  parseAureyScreenContext,
  scopeForScreen,
  scopeFromParams,
  scopeKey,
  scopeToParams,
} from '@/features/aurey/aurey-routing';
import type { AureyContext } from '@/features/aurey/aurey.types';

const base: AureyContext = {
  screen: { screen: 'home' },
  focusExam: null,
  viewedExam: null,
  activeTopic: null,
  activeSession: null,
  weakestTopics: [],
  skippedSessionsCount: 0,
  dailyMinutesBudget: null,
  todaysPlan: [],
};

describe('buildOpeningPrompts', () => {
  it('falls back to the evergreen row when there is no data', () => {
    expect(buildOpeningPrompts(base).map((prompt) => prompt.title)).toEqual(['Come funziona Examly?']);
  });

  it('puts the exam row first on the exams tab', () => {
    const titles = buildOpeningPrompts({
      ...base,
      screen: { screen: 'esami' },
      focusExam: { id: 'e1', name: 'Statistica', daysLeft: 12 },
      weakestTopics: [{ title: "Test d'ipotesi", masteryPercent: 30 }],
    }).map((prompt) => prompt.title);
    expect(titles[0]).toBe('Da dove inizio con Statistica?');
    expect(titles).toHaveLength(2);
  });

  it('offers the skipped-sessions row on the calendar only when there are some', () => {
    const calendar = { ...base, screen: { screen: 'calendario' } };
    expect(buildOpeningPrompts(calendar).some((p) => p.title === 'Ho saltato delle sessioni')).toBe(false);
    expect(
      buildOpeningPrompts({ ...calendar, skippedSessionsCount: 2 }).some(
        (p) => p.title === 'Ho saltato delle sessioni',
      ),
    ).toBe(true);
  });
});

describe('buildContextualChips on the fullscreen Aurey', () => {
  const global = { ...base, screen: { screen: 'assistente' as const } };

  it('offers the exam chip and the skipped-session chip, as the board does', () => {
    const chips = buildContextualChips({
      ...global,
      focusExam: { id: 'e1', name: 'Statistica', daysLeft: 12 },
      skippedSessionsCount: 1,
    });
    expect(chips).toEqual(['Da dove inizio con Statistica?', 'Ho saltato una sessione, cosa faccio?']);
  });

  it('keeps the evergreen chip when there is no data to stand on', () => {
    expect(buildContextualChips(global)).toEqual(['Come funziona Examly?']);
  });
});

describe('thread scope', () => {
  // These keys are persisted: changing one orphans every thread saved under it.
  it('keeps the storage keys of the existing scopes and adds topic', () => {
    expect(scopeKey('global')).toBe('global');
    expect(scopeKey({ examId: 'e1' })).toBe('exam:e1');
    expect(scopeKey({ sessionId: 's1' })).toBe('session:s1');
    expect(scopeKey({ topicId: 't1' })).toBe('topic:t1');
  });

  it('does not mix an exam, a topic and a session sharing one id', () => {
    const keys = [{ examId: 'x' }, { topicId: 'x' }, { sessionId: 'x' }].map(scopeKey);
    expect(new Set(keys).size).toBe(3);
  });

  it('round-trips through the /assistant route params', () => {
    for (const scope of ['global', { examId: 'e' }, { topicId: 't' }, { sessionId: 's' }] as const) {
      const params = scopeToParams(scope);
      expect(scopeFromParams(params.scopeType, params.scopeId)).toEqual(scope);
    }
    expect(scopeFromParams('topic', undefined)).toBe('global');
  });

  it('gives a topic screen its own thread', () => {
    expect(scopeForScreen({ screen: 'argomento', topicId: 't1' })).toEqual({ topicId: 't1' });
    expect(scopeForScreen({ screen: 'home' })).toBe('global');
  });
});

describe('isAureyHidden', () => {
  it('hides the launcher on the step flows, whose pinned button it would cover', () => {
    expect(isAureyHidden('/program')).toBe(true);
    expect(isAureyHidden('/materials')).toBe(true);
  });

  it('keeps it on the pages that open them', () => {
    expect(isAureyHidden('/exam/e1')).toBe(false);
    expect(isAureyHidden('/topic/t1')).toBe(false);
  });

  it('hides it on the free timer, which has its own Aurey button', () => {
    expect(isAureyHidden('/timer')).toBe(true);
  });

  it('still tells Aurey that /materials is the Materiale screen', () => {
    expect(parseAureyScreenContext('/materials')).toEqual({ screen: 'materiale' });
  });
});
