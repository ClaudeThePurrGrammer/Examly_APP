import * as fs from 'fs';
import * as path from 'path';

import { AUREY_APP_ROUTES } from '@/features/aurey/aurey-app-routes';
import { APP_GUIDE } from '@/features/aurey/body/app-guide';
import { interpretAureyToolCall, isRealISODate } from '@/features/aurey/body/interpret';
import {
  buildAureySystemPrompt,
  messageLooksLikeAppQuestion,
  normalizePersonaContext,
  OWN_MODEL_LINE,
} from '@/features/aurey/body/persona';
import { AUREY_ROUTE_KEYS, AUREY_TOOL_SPECS, isKnownRouteKey } from '@/features/aurey/body/tools';

// The server's copy of Aurey's body. Loaded with `require` so the type-checker does not follow it into
// `server/`, which has its own project.
/* eslint-disable @typescript-eslint/no-require-imports */
const serverPersona = require('../../../../server/lib/aurey/persona');
const serverActions = require('../../../../server/lib/aurey/actions');
/* eslint-enable @typescript-eslint/no-require-imports */

const SERVER_DIR = path.resolve(__dirname, '../../../../server');
const lf = (text: string) => text.replace(/\r\n/g, '\n');

/** The server reads its app guide relative to the working directory, which on Vercel is `server/`. */
function inServerDir<T>(fn: () => T): T {
  const previous = process.cwd();
  process.chdir(SERVER_DIR);
  try {
    return fn();
  } finally {
    process.chdir(previous);
  }
}

const FULL_CONTEXT = {
  screen: { screen: 'home' },
  focusExam: { id: 'e1', name: 'Analisi I', daysLeft: 12 },
  viewedExam: null,
  activeTopic: { id: 't1', title: 'Limiti', masteryPercent: 40 },
  activeSession: { id: 's1', title: 'Ripasso limiti', durationMinutes: 25 },
  weakestTopics: [
    { title: 'Derivate', masteryPercent: 20 },
    { title: 'Integrali', masteryPercent: 35 },
  ],
  skippedSessionsCount: 2,
  dailyMinutesBudget: 90,
  todaysPlan: ['Limiti', 'Derivate'],
};

const STUDY_MESSAGE = 'Spiegami la ricorsione';
const APP_MESSAGE = 'Come aggiungo un esame?';

describe('Aurey body: parity with the server', () => {
  it('uses the same persona, rules and tools blocks', () => {
    const args = {
      mode: 'study',
      context: null,
      lastUserMessage: STUDY_MESSAGE,
    } as const;
    expect(buildAureySystemPrompt(args)).toBe(lf(serverPersona.buildAureySystemPrompt(args)));
  });

  it('writes the same context block, apart from the plan line', () => {
    const client = buildAureySystemPrompt({
      mode: 'study',
      context: normalizePersonaContext(FULL_CONTEXT),
      lastUserMessage: STUDY_MESSAGE,
    });
    const server = lf(
      serverPersona.buildAureySystemPrompt({
        mode: 'study',
        context: serverPersona.normalizePersonaContext(FULL_CONTEXT, 'free'),
        lastUserMessage: STUDY_MESSAGE,
      }),
    );
    const dropLast = (text: string) => text.split('\n').slice(0, -1).join('\n');
    expect(server.split('\n').pop()).toBe('Piano Aurey dello studente: Free.');
    expect(client.split('\n').pop()).toBe(OWN_MODEL_LINE);
    expect(dropLast(client)).toBe(dropLast(server));
  });

  it('normalizes arbitrary context the same way', () => {
    const inputs: unknown[] = [
      null,
      'testo',
      {},
      { focusExam: { name: '', daysLeft: 3 } },
      FULL_CONTEXT,
      {
        weakestTopics: [{ title: 'a', masteryPercent: NaN }, 5, null, { title: 'b', masteryPercent: 10 }],
        todaysPlan: ['x'.repeat(500), 3],
        skippedSessionsCount: -4,
        dailyMinutesBudget: Infinity,
      },
    ];
    for (const raw of inputs) {
      const server = serverPersona.normalizePersonaContext(raw, 'free');
      const expected = server === null ? null : (({ plan: _plan, ...rest }) => rest)(server);
      expect(normalizePersonaContext(raw)).toEqual(expected);
    }
  });

  it('ships the server’s app guide and adds it under the same rules', () => {
    expect(APP_GUIDE).toBe(lf(fs.readFileSync(path.join(SERVER_DIR, 'lib/aurey/app-guide.md'), 'utf8')));

    const args = {
      mode: 'study',
      context: null,
      lastUserMessage: APP_MESSAGE,
    } as const;
    const server = inServerDir(() => serverPersona.buildAureySystemPrompt(args));
    const client = buildAureySystemPrompt(args);
    expect(client).toContain(APP_GUIDE);
    expect(client).toBe(lf(server));
  });

  it('declares the same tools', () => {
    const declared = serverActions.AUREY_TOOLS[0].functionDeclarations;
    expect(AUREY_TOOL_SPECS.map((tool) => tool.name)).toEqual(
      declared.map((tool: { name: string }) => tool.name),
    );
    for (const spec of AUREY_TOOL_SPECS) {
      const twin = declared.find((tool: { name: string }) => tool.name === spec.name);
      const properties = (spec.parameters as { properties: Record<string, unknown> }).properties;
      expect(spec.description).toBe(twin.description);
      expect(Object.keys(properties)).toEqual(Object.keys(twin.parameters.properties));
      expect((spec.parameters as { required: string[] }).required).toEqual(twin.parameters.required);
    }
    const screen = AUREY_TOOL_SPECS.find((tool) => tool.name === 'suggest_screen');
    const screenProps = (screen?.parameters as { properties: { routeKey: { enum: string[] } } }).properties;
    const twinEnum = declared.find((tool: { name: string }) => tool.name === 'suggest_screen').parameters
      .properties.routeKey.enum;
    expect(screenProps.routeKey.enum).toEqual(twinEnum);
  });

  it('interprets tool calls the same way', () => {
    const calls = [
      {
        name: 'propose_add_exam',
        args: {
          examName: 'Analisi I',
          courseName: 'Matematica',
          date: '2026-12-01',
        },
      },
      {
        name: 'propose_add_exam',
        args: {
          examName: 'Analisi I',
          courseName: 'Matematica',
          date: '2026-02-31',
        },
      },
      { name: 'propose_add_exam', args: {} },
      {
        name: 'propose_add_topic',
        args: { topicTitle: 'Limiti', examName: 'Analisi I' },
      },
      {
        name: 'propose_add_topic',
        args: { topicTitle: 'x'.repeat(500), examName: 'Analisi I' },
      },
      {
        name: 'propose_move_session',
        args: { topicName: 'Limiti', newDate: '2026-11-09' },
      },
      { name: 'propose_start_session', args: { topicName: 'Limiti' } },
      {
        name: 'propose_start_session',
        args: { topicName: 'Limiti', durationMinutes: 25 },
      },
      {
        name: 'propose_start_session',
        args: { topicName: 'Limiti', durationMinutes: 4 },
      },
      {
        name: 'propose_start_session',
        args: { topicName: 'Limiti', durationMinutes: 241 },
      },
      {
        name: 'propose_start_session',
        args: { topicName: 'Limiti', durationMinutes: 25.5 },
      },
      {
        name: 'propose_start_session',
        args: { topicName: 'Limiti', durationMinutes: '25' },
      },
      {
        name: 'propose_create_reminder',
        args: { title: 'Chiamare', date: '2026-11-10' },
      },
      { name: 'suggest_screen', args: { routeKey: 'esami' } },
      { name: 'suggest_screen', args: { routeKey: 'constructor' } },
      { name: 'suggest_screen', args: { routeKey: 'nope' } },
      { name: 'delete_everything', args: {} },
    ];
    for (const call of calls) {
      expect(interpretAureyToolCall(call)).toEqual(serverActions.interpretAureyToolCall(call));
    }
  });
});

describe('Aurey body: on the phone', () => {
  it('knows exactly the routes the app has', () => {
    expect([...AUREY_ROUTE_KEYS].sort()).toEqual(Object.keys(AUREY_APP_ROUTES).sort());
  });

  it('accepts only own route keys', () => {
    for (const key of AUREY_ROUTE_KEYS) expect(isKnownRouteKey(key)).toBe(true);
    for (const bad of ['constructor', '__proto__', 'toString', '', 42, null]) {
      expect(isKnownRouteKey(bad)).toBe(false);
    }
  });

  it('checks that dates are real days', () => {
    expect(isRealISODate('2026-02-28')).toBe(true);
    expect(isRealISODate('2028-02-29')).toBe(true);
    expect(isRealISODate('2026-02-29')).toBe(false);
    expect(isRealISODate('2026-2-3')).toBe(false);
    expect(isRealISODate(20261101)).toBe(false);
  });

  it('turns a valid call into a proposal with capped text', () => {
    const result = interpretAureyToolCall({
      name: 'propose_add_topic',
      args: { topicTitle: 'x'.repeat(500), examName: 'Analisi I' },
    });
    expect(result.kind).toBe('action');
    if (result.kind === 'action' && result.action.type === 'add_topic') {
      expect(result.action.topicTitle).toHaveLength(200);
    }
  });

  it('adds the app guide in app mode even for an unrelated question', () => {
    const prompt = buildAureySystemPrompt({
      mode: 'app',
      context: null,
      lastUserMessage: STUDY_MESSAGE,
    });
    expect(prompt).toContain(APP_GUIDE);
    expect(
      buildAureySystemPrompt({
        mode: 'study',
        context: null,
        lastUserMessage: STUDY_MESSAGE,
      }),
    ).not.toContain(APP_GUIDE);
  });

  it('recognizes how-to questions about the app', () => {
    expect(messageLooksLikeAppQuestion(APP_MESSAGE)).toBe(true);
    expect(messageLooksLikeAppQuestion(STUDY_MESSAGE)).toBe(false);
  });
});
