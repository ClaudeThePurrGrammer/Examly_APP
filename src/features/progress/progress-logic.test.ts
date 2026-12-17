import {
  canExpand,
  COLLAPSED_TOPIC_COUNT,
  countByStatus,
  distributionAria,
  eyebrowLabel,
  filterTopicEntries,
  heroCaption,
  legendLabel,
  shortExamLabels,
  toggleStatus,
  visibleTopics,
} from '@/features/progress/progress-logic';
import type { MasteryLevel } from '@/types';

const entry = (examId: string, mastery: MasteryLevel) => ({ topic: { examId, mastery } });

describe('countByStatus', () => {
  it('buckets mastery 0-1 / 2 / 3-4 like topicStatus', () => {
    const counts = countByStatus([0, 1, 1, 2, 3, 3, 4].map((mastery) => ({ mastery: mastery as MasteryLevel })));
    expect(counts).toEqual({ attenzione: 3, 'in-corso': 1, consolidato: 3 });
  });

  it('is all zeros for no topics', () => {
    expect(countByStatus([])).toEqual({ attenzione: 0, 'in-corso': 0, consolidato: 0 });
  });
});

describe('labels', () => {
  it('writes the legend in the board wording', () => {
    expect(legendLabel('attenzione', 3)).toBe('3 da attenzione');
    expect(legendLabel('in-corso', 5)).toBe('5 in corso');
    expect(legendLabel('consolidato', 4)).toBe('4 consolidati');
    expect(legendLabel('consolidato', 1)).toBe('1 consolidato');
  });

  it('spells the distribution for screen readers', () => {
    expect(distributionAria({ attenzione: 5, 'in-corso': 3, consolidato: 5 })).toBe(
      'Argomenti: 5 da attenzione, 3 in corso, 5 consolidati',
    );
  });

  it('builds the eyebrow', () => {
    expect(eyebrowLabel(3, 13)).toBe('3 esami · 13 argomenti');
    expect(eyebrowLabel(1, 1)).toBe('1 esame · 1 argomento');
    expect(eyebrowLabel(2, 0)).toBe('2 esami');
  });

  it('says which exams the average covers', () => {
    expect(heroCaption(3)).toBe('Sugli argomenti dei 3 esami ancora da sostenere.');
    expect(heroCaption(1)).toBe('Sugli argomenti dell’esame ancora da sostenere.');
    expect(heroCaption(0)).toBe('Nessun esame ancora da sostenere.');
  });
});

describe('filterTopicEntries', () => {
  const entries = [entry('a', 0), entry('a', 2), entry('b', 1), entry('b', 4)];

  it('returns everything without filters, in order', () => {
    expect(filterTopicEntries(entries, { examId: null, status: null })).toEqual(entries);
  });

  it('filters by exam', () => {
    expect(filterTopicEntries(entries, { examId: 'b', status: null })).toEqual([entries[2], entries[3]]);
  });

  it('filters by status', () => {
    expect(filterTopicEntries(entries, { examId: null, status: 'attenzione' })).toEqual([entries[0], entries[2]]);
  });

  it('combines both', () => {
    expect(filterTopicEntries(entries, { examId: 'a', status: 'in-corso' })).toEqual([entries[1]]);
    expect(filterTopicEntries(entries, { examId: 'a', status: 'consolidato' })).toEqual([]);
  });
});

describe('toggleStatus', () => {
  it('selects, switches and clears', () => {
    expect(toggleStatus(null, 'attenzione')).toBe('attenzione');
    expect(toggleStatus('attenzione', 'in-corso')).toBe('in-corso');
    expect(toggleStatus('in-corso', 'in-corso')).toBeNull();
  });
});

describe('list collapse', () => {
  const items = [1, 2, 3, 4, 5, 6, 7];

  it('shows the first five, or everything once expanded', () => {
    expect(COLLAPSED_TOPIC_COUNT).toBe(5);
    expect(visibleTopics(items, false)).toEqual([1, 2, 3, 4, 5]);
    expect(visibleTopics(items, true)).toEqual(items);
  });

  it('offers "Mostra tutti" only above five', () => {
    expect(canExpand(5)).toBe(false);
    expect(canExpand(6)).toBe(true);
  });
});

describe('shortExamLabels', () => {
  const labels = (names: string[]) =>
    shortExamLabels(names.map((name, index) => ({ id: String(index), name }))) as Record<string, string>;

  it('takes the first significant word', () => {
    const result = labels(['Fisica Applicata all’Informatica', 'Calcolo Numerico', 'Statistica']);
    expect(result).toEqual({ '0': 'Fisica', '1': 'Calcolo', '2': 'Statistica' });
  });

  it('skips articles and prepositions, with straight or curly apostrophes', () => {
    const result = labels(["L'Informatica di base", 'Il Diritto', 'Economia e Gestione delle Imprese']);
    expect(result).toEqual({ '0': 'Informatica', '1': 'Diritto', '2': 'Economia' });
  });

  it('adds words only to the names that collide', () => {
    const result = labels(['Fisica 1', 'Fisica 2', 'Chimica']);
    expect(result).toEqual({ '0': 'Fisica 1', '1': 'Fisica 2', '2': 'Chimica' });
  });

  it('keeps identical names as they are and never returns an empty label', () => {
    const result = labels(['Analisi', 'Analisi', '   ', 'di la']);
    expect(result['0']).toBe('Analisi');
    expect(result['1']).toBe('Analisi');
    expect(result['2']).toBe('Esame');
    expect(result['3']).toBe('di');
  });
});
