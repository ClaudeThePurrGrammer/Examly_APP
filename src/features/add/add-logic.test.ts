import {
  countdownLabel,
  courseInitials,
  coursePreview,
  dateRequirement,
  dateTile,
  datedPreview,
  dismissNameError,
  durationLabel,
  examPreview,
  gateErrorFor,
  guardedSave,
  helperLine,
  isDirty,
  knownId,
  liveTimeError,
  longDateLabel,
  nameRequirement,
  summarize,
  topicPreview,
  textParam,
  validIsoDate,
} from '@/features/add/add-logic';
import { emptyDraft } from '@/features/calendar/event-draft';

const TODAY = new Date(2026, 9, 3);

describe('summarize', () => {
  it('closes the ring one requirement at a time', () => {
    const name = nameRequirement('', 'il nome', 'Dai un nome all’esame.');
    const date = dateRequirement(null, 'Scegli la data dell’esame.');
    expect(summarize([name, date]).ring).toBe(0);
    expect(summarize([{ ...name, ok: true }, date]).ring).toBe(0.5);
    const full = summarize([
      { ...name, ok: true },
      { ...date, ok: true },
    ]);
    expect(full.ring).toBe(1);
    expect(full.valid).toBe(true);
  });

  it('reports the first failing requirement and every missing piece', () => {
    const s = summarize([nameRequirement('  ', 'il nome', 'm1'), dateRequirement(null, 'm2')]);
    expect(s.first?.message).toBe('m1');
    expect(s.missing).toEqual(['il nome', 'la data']);
  });

  it('lets a requirement own a share of the ring', () => {
    const s = summarize([
      { field: 'course', ok: true, missing: '', message: '' },
      { field: 'time', ok: false, missing: 'l’orario', message: '', done: 1, of: 2 },
    ]);
    expect(s.ring).toBeCloseTo(2 / 3);
  });
});

describe('helperLine', () => {
  const ok = summarize([]);
  const missing = summarize([nameRequirement('', 'il nome', ''), dateRequirement(null, '')]);
  it('names what is missing', () => {
    expect(helperLine(missing)).toEqual({ text: 'Ti manca il nome e la data.', good: false });
  });
  it('names a single missing piece', () => {
    const noName = summarize([nameRequirement('', 'il nome', ''), dateRequirement('2026-10-17', '')]);
    expect(helperLine(noName)).toEqual({ text: 'Ti manca il nome.', good: false });
    const noDate = summarize([nameRequirement('Analisi', 'il nome', ''), dateRequirement(null, '')]);
    expect(helperLine(noDate)).toEqual({ text: 'Ti manca la data.', good: false });
  });
  it('says ready when creating', () => {
    expect(helperLine(ok)).toEqual({ text: 'Tutto pronto.', good: true });
  });
  it('tells edits apart from an untouched form', () => {
    expect(helperLine(ok, true).text).toBe('Modifiche da salvare.');
    expect(helperLine(ok, false)).toEqual({ text: 'Nessuna modifica.', good: false });
  });
});

describe('isDirty', () => {
  it('sees a changed lesson draft', () => {
    const initial = { ...emptyDraft('lezione', 'c1'), start: '10:00', end: '12:00' };
    expect(isDirty({ ...initial }, initial)).toBe(false);
    expect(isDirty({ ...initial, end: '12:30' }, initial)).toBe(true);
    expect(isDirty({ ...initial, weekday: 4 as const }, initial)).toBe(true);
    expect(isDirty({ ...initial, room: 'B2' }, initial)).toBe(true);
  });
  it('compares field by field', () => {
    expect(isDirty({ a: 1, b: 'x' }, { a: 1, b: 'x' })).toBe(false);
    expect(isDirty({ a: 1, b: 'y' }, { a: 1, b: 'x' })).toBe(true);
  });
});

describe('labels', () => {
  it('counts down in the board words', () => {
    expect(countdownLabel(0)).toBe('oggi');
    expect(countdownLabel(1)).toBe('domani');
    expect(countdownLabel(-2)).toBe('scaduta');
    expect(countdownLabel(14)).toBe('tra 14 gg');
  });
  it('builds a date tile', () => {
    expect(dateTile('2026-10-17')).toEqual({ tileMain: '17', tileSub: 'OTT' });
    expect(dateTile(null)).toEqual({ tileMain: '—', tileSub: 'DATA' });
  });
  it('takes course initials', () => {
    expect(courseInitials('Programmazione II')).toBe('PI');
    expect(courseInitials('Statistica')).toBe('ST');
    expect(courseInitials('  ')).toBe('·');
  });
  it('formats a lesson length', () => {
    expect(durationLabel('10:30', '12:30')).toBe('2 h');
    expect(durationLabel('09:00', '10:30')).toBe('1 h 30');
    expect(durationLabel('09:00', '09:45')).toBe('45 min');
    expect(durationLabel('11:00', '10:00')).toBe('');
    expect(durationLabel('', '10:00')).toBe('');
  });
});

describe('previews', () => {
  it('shows a placeholder exam until named and dated', () => {
    const empty = examPreview({ name: '', date: null, courseName: null }, TODAY);
    expect(empty).toMatchObject({
      title: 'Nome dell’esame',
      placeholder: true,
      tone: 'neutral',
      tileMain: '—',
    });
    const full = examPreview({ name: 'Analisi', date: '2026-10-17', courseName: 'Statistica' }, TODAY);
    expect(full).toMatchObject({ tone: 'accent', pill: 'tra 14 gg', sub: 'Statistica · sabato 17 ottobre' });
  });
  it('previews a course by initials', () => {
    expect(coursePreview({ name: 'Calcolo Numerico' }).tileMain).toBe('CN');
  });

  it('shows today and tomorrow in the exam pill', () => {
    expect(examPreview({ name: 'A', date: '2026-10-03', courseName: null }, TODAY).pill).toBe('oggi');
    expect(examPreview({ name: 'A', date: '2026-10-04', courseName: null }, TODAY).pill).toBe('domani');
  });
  it('keeps the exam subline to what is known', () => {
    expect(examPreview({ name: 'A', date: null, courseName: 'Statistica' }, TODAY).sub).toBe('Statistica');
    const dateOnly = examPreview({ name: 'A', date: '2026-10-17', courseName: null }, TODAY);
    expect(dateOnly.sub).toBe('');
    expect(dateOnly.tone).toBe('accent');
  });

  it('previews an empty course as a placeholder', () => {
    expect(coursePreview({ name: '  ' })).toMatchObject({
      tone: 'neutral',
      tileMain: '·',
      title: 'Nome del corso',
      placeholder: true,
    });
  });
  it('takes initials from one letter, lowercase and long names', () => {
    expect(coursePreview({ name: 'a' }).tileMain).toBe('A');
    expect(coursePreview({ name: 'analisi matematica' }).tileMain).toBe('AM');
    expect(coursePreview({ name: 'Fisica Tecnica Applicata' }).tileMain).toBe('FT');
  });

  it('previews a topic with a placeholder, then with its exam', () => {
    expect(topicPreview({ title: '', examName: null })).toMatchObject({
      tileMain: '0%',
      title: 'Nome dell’argomento',
      placeholder: true,
      sub: '',
      pill: 'Da verificare',
      pillTone: 'neutral',
    });
    expect(topicPreview({ title: ' Limiti ', examName: 'Analisi' })).toMatchObject({
      title: 'Limiti',
      placeholder: false,
      sub: 'Analisi',
    });
  });

  it('previews a promemoria with its date in the subline', () => {
    const model = datedPreview(
      { title: 'Ritirare i libri', date: '2026-10-05', placeholder: 'Cosa devi fare', label: 'Promemoria' },
      TODAY,
    );
    expect(model).toMatchObject({
      tone: 'warm',
      sub: 'Promemoria · lunedì 5 ottobre',
      pill: 'tra 2 gg',
      pillTone: 'warm',
      placeholder: false,
    });
  });
});

describe('longDateLabel', () => {
  it('writes weekday, day and month', () => {
    expect(longDateLabel('2026-10-17')).toBe('sabato 17 ottobre');
    expect(longDateLabel('2026-12-25')).toBe('venerdì 25 dicembre');
  });
  it('gives back what it cannot read', () => {
    expect(longDateLabel('2026-02-31')).toBe('2026-02-31');
  });
});

describe('gate rules', () => {
  const missing = summarize([
    nameRequirement('', 'il nome', 'Dai un nome.'),
    dateRequirement(null, 'Scegli.'),
  ]);

  it('shows the first failing requirement and nothing when valid', () => {
    expect(gateErrorFor(missing)).toEqual({ field: 'name', message: 'Dai un nome.' });
    expect(gateErrorFor(summarize([]))).toBeNull();
  });

  it('lets typing dismiss only a name error', () => {
    expect(dismissNameError({ field: 'name', message: 'm' })).toBeNull();
    const date = { field: 'date', message: 'm' } as const;
    expect(dismissNameError(date)).toBe(date);
    expect(dismissNameError(null)).toBeNull();
  });

  it('writes once, stays closed after a success and reopens after a failure', async () => {
    const guard = { busy: false };
    const ok = jest.fn(async () => {});
    expect(await guardedSave(guard, ok)).toBe('saved');
    expect(await guardedSave(guard, ok)).toBe('skipped');
    expect(ok).toHaveBeenCalledTimes(1);

    const retry = { busy: false };
    expect(
      await guardedSave(retry, async () => {
        throw new Error('disk');
      }),
    ).toBe('failed');
    expect(retry.busy).toBe(false);
    expect(await guardedSave(retry, ok)).toBe('saved');
  });

  it('keeps the lesson time error out of the way until Salva was pressed', () => {
    const reversed = summarize([
      { field: 'time', ok: false, missing: 'un orario di fine valido', message: 'Fine dopo inizio.' },
    ]);
    expect(liveTimeError(reversed, 0)).toBeNull();
    expect(liveTimeError(reversed, 1)).toBe('Fine dopo inizio.');
    expect(liveTimeError(missing, 3)).toBeNull();
    expect(liveTimeError(summarize([]), 3)).toBeNull();
  });
});

describe('route params', () => {
  it('keeps only real ISO days', () => {
    expect(validIsoDate('2026-10-17')).toBe('2026-10-17');
    expect(validIsoDate('2026-02-31')).toBeNull();
    expect(validIsoDate('17/10/2026')).toBeNull();
    expect(validIsoDate(undefined)).toBeNull();
    expect(validIsoDate(['2026-10-17'])).toBeNull();
  });
  it('drops ids that are not in the list', () => {
    expect(knownId('c1', ['c1', 'c2'])).toBe('c1');
    expect(knownId('zz', ['c1'])).toBeNull();
    expect(knownId(undefined, ['c1'])).toBeNull();
  });
  it('reads text params defensively', () => {
    expect(textParam('Analisi')).toBe('Analisi');
    expect(textParam(undefined)).toBe('');
    expect(textParam(['a', 'b'])).toBe('');
  });
});
