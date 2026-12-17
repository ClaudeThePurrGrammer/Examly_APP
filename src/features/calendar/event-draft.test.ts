import { helperLine, summarize } from '@/features/add/add-logic';
import {
  emptyDraft,
  eventPreview,
  eventRequirements,
  toDeadlineInput,
  toLessonInput,
} from '@/features/calendar/event-draft';

const TODAY = new Date(2026, 9, 3);
const courses = [{ id: 'c1', name: 'Statistica' }];

describe('eventRequirements', () => {
  it('asks a scadenza for title and date only', () => {
    const s = summarize(eventRequirements(emptyDraft('scadenza', 'c1')));
    expect(s.missing).toEqual(['il titolo', 'la data']);
    expect(s.first?.field).toBe('name');
  });

  it('words a promemoria as "cosa fare"', () => {
    expect(summarize(eventRequirements(emptyDraft('task', null))).missing[0]).toBe('cosa fare');
  });

  it('pre-selects the first course for a lesson and waits for the times', () => {
    const draft = emptyDraft('lezione', 'c1');
    expect(draft.courseId).toBe('c1');
    const s = summarize(eventRequirements(draft));
    expect(s.missing).toEqual(['l’orario']);
    expect(s.ring).toBeCloseTo(1 / 3);
  });

  it('flags an end before the start, with the ring already closed', () => {
    const s = summarize(eventRequirements({ ...emptyDraft('lezione', 'c1'), start: '11:00', end: '10:00' }));
    expect(s.valid).toBe(false);
    expect(s.missing).toEqual(['un orario di fine valido']);
    expect(s.ring).toBe(1);
  });

  it('is valid with a sane range', () => {
    const draft = { ...emptyDraft('lezione', 'c1'), start: '10:00', end: '12:00' };
    expect(summarize(eventRequirements(draft)).valid).toBe(true);
    expect(toLessonInput(draft)).toMatchObject({ courseId: 'c1', startTime: '10:00', location: undefined });
  });
});

describe('messages', () => {
  const lesson = (patch: object = {}, course: string | null = 'c1') => ({
    ...emptyDraft('lezione', course),
    ...patch,
  });

  it('asks a scadenza for its title and date by name', () => {
    const [name, date] = eventRequirements(emptyDraft('scadenza', null));
    expect(name).toMatchObject({ field: 'name', message: 'Dai un titolo alla scadenza.' });
    expect(date).toMatchObject({ field: 'date', message: 'Scegli la data della scadenza.' });
  });

  it('asks a promemoria for a name and a date', () => {
    const [name, date] = eventRequirements(emptyDraft('task', null));
    expect(name).toMatchObject({ field: 'name', message: 'Dai un nome al promemoria.' });
    expect(date).toMatchObject({ field: 'date', message: 'Scegli la data del promemoria.' });
    const named = summarize(eventRequirements({ ...emptyDraft('task', null), title: 'Libri' }));
    expect(named.missing).toEqual(['la data']);
    expect(named.first?.message).toBe('Scegli la data del promemoria.');
  });

  it('puts a missing course under the time block', () => {
    const [course] = eventRequirements(lesson({}, null));
    expect(course).toMatchObject({
      field: 'time',
      ok: false,
      message: 'Aggiungi prima un corso a cui collegare la lezione.',
    });
  });

  it('words a missing range and a reversed one', () => {
    expect(summarize(eventRequirements(lesson())).first?.message).toBe(
      'Scegli l’ora di inizio e quella di fine.',
    );
    const reversed = summarize(eventRequirements(lesson({ start: '11:00', end: '10:00' })));
    expect(reversed.first).toMatchObject({
      field: 'time',
      message: "L'orario di fine deve essere dopo quello di inizio.",
    });
  });
});

describe('lesson helper line', () => {
  const line = (patch: object, course: string | null = 'c1') => {
    const summary = summarize(eventRequirements({ ...emptyDraft('lezione', course), ...patch }));
    return { text: helperLine(summary).text, ring: summary.ring };
  };

  it('names the course and the times when both are missing', () => {
    const { text, ring } = line({}, null);
    expect(text).toBe('Ti manca il corso e l’orario.');
    expect(ring).toBe(0);
  });
  it('names the course and a valid end when the range is reversed', () => {
    const { text, ring } = line({ start: '11:00', end: '10:00' }, null);
    expect(text).toBe('Ti manca il corso e un orario di fine valido.');
    expect(ring).toBeCloseTo(2 / 3);
  });
  it('counts a lone start or a lone end as a third of the ring', () => {
    for (const patch of [{ start: '09:00' }, { end: '11:00' }]) {
      const { text, ring } = line(patch);
      expect(text).toBe('Ti manca l’orario.');
      expect(ring).toBeCloseTo(2 / 3);
    }
  });
  it('treats an end equal to the start as invalid', () => {
    const { text, ring } = line({ start: '10:00', end: '10:00' });
    expect(text).toBe('Ti manca un orario di fine valido.');
    expect(ring).toBe(1);
  });
});

describe('eventPreview', () => {
  it('shows placeholders for an empty scadenza and lesson', () => {
    expect(eventPreview(emptyDraft('scadenza', null), courses, TODAY)).toMatchObject({
      tone: 'neutral',
      tileMain: '—',
      title: 'Titolo della scadenza',
      placeholder: true,
      sub: 'Scadenza',
      pill: undefined,
    });
    expect(eventPreview(emptyDraft('lezione', null), courses, TODAY)).toMatchObject({
      tone: 'neutral',
      tileMain: 'LUN',
      title: 'Scegli un corso',
      placeholder: true,
      sub: '--:-- – --:--',
      pill: undefined,
    });
  });

  it('marks a scadenza in the past as scaduta', () => {
    const draft = { ...emptyDraft('scadenza', null), title: 'Relazione', date: '2026-10-01' as const };
    expect(eventPreview(draft, courses, TODAY)).toMatchObject({ pill: 'scaduta', tone: 'warm' });
  });

  it('shows weekday tile, range and length for a lesson', () => {
    const draft = {
      ...emptyDraft('lezione', 'c1'),
      weekday: 3 as const,
      start: '10:30',
      end: '12:30',
      room: 'Aula B2',
    };
    expect(eventPreview(draft, courses, TODAY)).toMatchObject({
      tileMain: 'MER',
      title: 'Statistica',
      sub: '10:30 – 12:30 · Aula B2',
      pill: '2 h',
    });
  });

  it('puts the course in a deadline subline', () => {
    const draft = { ...emptyDraft('scadenza', null), title: 'Relazione', date: '2026-10-09', courseId: 'c1' };
    expect(eventPreview(draft, courses, TODAY)).toMatchObject({
      sub: 'Scadenza · Statistica',
      pill: 'tra 6 gg',
    });
    expect(toDeadlineInput(draft)).toEqual({ title: 'Relazione', date: '2026-10-09', courseId: 'c1' });
  });
});
